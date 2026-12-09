const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const env = require("../config/env");
const { sendEmail } = require("../config/email");
const Department = require("../models/Department");
const Invitation = require("../models/Invitation");
const Membership = require("../models/Membership");
const Organization = require("../models/Organization");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { buildTeamInvitationEmail } = require("../utils/emailTemplates");
const { recordAuditLog } = require("./auditService");
const { formatUser, formatOrganization, formatMembership, signAuthToken } = require("./authService");

const INVITE_EXPIRY_DAYS = 7;

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function buildAcceptUrl(rawToken) {
  const base = (env.clientUrl || "http://localhost:3000").replace(/\/$/, "");
  return `${base}/accept-invite?token=${encodeURIComponent(rawToken)}`;
}

function formatMember(m) {
  return {
    id: m._id,
    userId: m.userId?._id || m.userId,
    name: m.userId?.name || "Member",
    email: m.userId?.email || "",
    jobTitle: m.userId?.profile?.jobTitle || "",
    role: m.role,
    status: m.status,
    departmentId: m.departmentId?._id || m.departmentId || null,
    departmentName: m.departmentId?.name || "",
    createdAt: m.createdAt,
  };
}

function formatInvite(inv) {
  return {
    id: inv._id,
    email: inv.email,
    role: inv.role,
    departmentId: inv.departmentId?._id || inv.departmentId || null,
    departmentName: inv.departmentId?.name || "",
    invitedByName: inv.invitedBy?.name || "Admin",
    expiresAt: inv.expiresAt,
    createdAt: inv.createdAt,
  };
}

async function listTeam({ organizationId, role }) {
  const [memberships, departments, invitations] = await Promise.all([
    Membership.find({ organizationId })
      .populate("userId", "name email profile status")
      .populate("departmentId", "name")
      .sort({ createdAt: 1 }),
    Department.find({ organizationId, status: "active" }).sort({ name: 1 }).select("name"),
    role === "Admin"
      ? Invitation.find({
          organizationId,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        })
          .populate("departmentId", "name")
          .populate("invitedBy", "name")
          .sort({ createdAt: -1 })
      : Promise.resolve([]),
  ]);

  return {
    members: memberships.filter((m) => m.userId).map(formatMember),
    invitations: invitations.map(formatInvite),
    departments: departments.map((d) => ({ id: d._id, name: d.name })),
  };
}

async function createInvitation({
  organizationId,
  actorUser,
  organization,
  payload,
}) {
  const normalizedEmail = payload.email.trim().toLowerCase();

  if (payload.departmentId) {
    const dept = await Department.findOne({ _id: payload.departmentId, organizationId });
    if (!dept) {
      throw new AppError("Selected department does not belong to this workspace", 400);
    }
  }

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    const existingMembership = await Membership.findOne({
      organizationId,
      userId: existingUser._id,
    });
    if (existingMembership) {
      throw new AppError("This user is already a member of your workspace", 409);
    }
  }

  await Invitation.updateMany(
    { organizationId, email: normalizedEmail, acceptedAt: null, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  const rawToken = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  const inv = await Invitation.create({
    organizationId,
    email: normalizedEmail,
    role: payload.role,
    departmentId: payload.departmentId || null,
    invitedBy: actorUser._id,
    tokenHash: hashToken(rawToken),
    expiresAt,
  });

  const acceptUrl = buildAcceptUrl(rawToken);

  try {
    await sendEmail({
      to: normalizedEmail,
      ...buildTeamInvitationEmail({
        inviterName: actorUser.name,
        companyName: organization.name,
        role: payload.role,
        acceptUrl,
        expiryDays: INVITE_EXPIRY_DAYS,
      }),
    });
  } catch (err) {
    await Invitation.deleteOne({ _id: inv._id });
    throw err;
  }

  await recordAuditLog({
    organizationId,
    actorId: actorUser._id,
    action: "invitation.sent",
    entityType: "invitation",
    entityId: inv._id,
    after: { email: normalizedEmail, role: payload.role },
  });

  const populated = await Invitation.findById(inv._id)
    .populate("departmentId", "name")
    .populate("invitedBy", "name");

  return {
    invitation: formatInvite(populated),
    acceptUrl,
  };
}

async function resendInvitation({ organizationId, actorUser, organization, invitationId }) {
  const inv = await Invitation.findOne({
    _id: invitationId,
    organizationId,
    acceptedAt: null,
    revokedAt: null,
  });

  if (!inv) {
    throw new AppError("Pending invitation not found", 404);
  }

  const rawToken = crypto.randomBytes(24).toString("hex");
  inv.tokenHash = hashToken(rawToken);
  inv.expiresAt = new Date(Date.now() + INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
  await inv.save();

  const acceptUrl = buildAcceptUrl(rawToken);
  await sendEmail({
    to: inv.email,
    ...buildTeamInvitationEmail({
      inviterName: actorUser.name,
      companyName: organization.name,
      role: inv.role,
      acceptUrl,
      expiryDays: INVITE_EXPIRY_DAYS,
    }),
  });

  const populated = await Invitation.findById(inv._id)
    .populate("departmentId", "name")
    .populate("invitedBy", "name");

  return {
    invitation: formatInvite(populated),
    acceptUrl,
  };
}

async function revokeInvitation({ organizationId, actorId, invitationId }) {
  const inv = await Invitation.findOne({
    _id: invitationId,
    organizationId,
    acceptedAt: null,
    revokedAt: null,
  });

  if (!inv) {
    throw new AppError("Pending invitation not found", 404);
  }

  inv.revokedAt = new Date();
  await inv.save();

  await recordAuditLog({
    organizationId,
    actorId,
    action: "invitation.revoked",
    entityType: "invitation",
    entityId: inv._id,
    before: { email: inv.email, role: inv.role },
  });
}

async function previewInvitation(rawToken) {
  if (!rawToken) {
    throw new AppError("Invitation token is required", 400);
  }
  const inv = await Invitation.findOne({
    tokenHash: hashToken(rawToken),
    acceptedAt: null,
    revokedAt: null,
  })
    .populate("organizationId", "name")
    .populate("invitedBy", "name");

  if (!inv || inv.expiresAt <= new Date() || !inv.organizationId) {
    throw new AppError("Invitation link is invalid or has expired", 400);
  }

  const existingUser = await User.findOne({ email: inv.email }).select("_id name");

  return {
    email: inv.email,
    role: inv.role,
    organizationName: inv.organizationId.name,
    invitedByName: inv.invitedBy?.name || "Admin",
    expiresAt: inv.expiresAt,
    existingUser: Boolean(existingUser),
  };
}

async function acceptInvitation({ token, name, password }) {
  const inv = await Invitation.findOne({
    tokenHash: hashToken(token),
    acceptedAt: null,
    revokedAt: null,
  }).populate("organizationId");

  if (!inv || inv.expiresAt <= new Date() || !inv.organizationId) {
    throw new AppError("Invitation link is invalid or has expired", 400);
  }

  let user = await User.findOne({ email: inv.email }).select("+passwordHash");
  if (!user) {
    if (!name || name.trim().length < 2) {
      throw new AppError("Full name is required to create your account", 400, [
        { field: "name", message: "Full name is required" },
      ]);
    }
    if (!password || password.length < 8) {
      throw new AppError("Password (min 8 chars) is required to create your account", 400, [
        { field: "password", message: "Password must be at least 8 characters" },
      ]);
    }
    const passwordHash = await bcrypt.hash(password, 12);
    user = await User.create({
      name: name.trim(),
      email: inv.email,
      passwordHash,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    });
  } else {
    if (!password) {
      throw new AppError("Enter your existing account password to accept this invitation", 400, [
        { field: "password", message: "Password is required" },
      ]);
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new AppError("Incorrect password for your existing account", 401);
    }
    if (user.status !== "active") {
      throw new AppError("Your user account is suspended", 403);
    }
  }

  let membership = await Membership.findOne({
    organizationId: inv.organizationId._id,
    userId: user._id,
  });

  if (membership) {
    membership.role = inv.role;
    membership.departmentId = inv.departmentId || membership.departmentId;
    membership.status = "active";
    await membership.save();
  } else {
    membership = await Membership.create({
      organizationId: inv.organizationId._id,
      userId: user._id,
      role: inv.role,
      departmentId: inv.departmentId || null,
      status: "active",
    });
  }

  inv.acceptedAt = new Date();
  await inv.save();

  await recordAuditLog({
    organizationId: inv.organizationId._id,
    actorId: user._id,
    action: "invitation.accepted",
    entityType: "membership",
    entityId: membership._id,
    after: { email: user.email, role: membership.role },
  });

  const memberships = await Membership.find({
    userId: user._id,
    status: "active",
  })
    .sort({ createdAt: 1 })
    .populate("organizationId");

  const { token: jwtToken, maxAgeMs } = signAuthToken({
    userId: user._id,
    organizationId: inv.organizationId._id,
    rememberMe: false,
  });

  return {
    token: jwtToken,
    maxAgeMs,
    session: {
      user: formatUser(user),
      organization: formatOrganization(inv.organizationId),
      role: membership.role,
      memberships: memberships.filter((m) => m.organizationId).map(formatMembership),
    },
  };
}

async function updateMember({ organizationId, actorId, memberId, payload }) {
  const membership = await Membership.findOne({ _id: memberId, organizationId });
  if (!membership) {
    throw new AppError("Workspace member not found", 404);
  }

  if (payload.departmentId) {
    const dept = await Department.findOne({ _id: payload.departmentId, organizationId });
    if (!dept) {
      throw new AppError("Selected department does not belong to this workspace", 400);
    }
  }

  const isCurrentlyActiveAdmin =
    membership.role === "Admin" && membership.status === "active";
  const nextRole = payload.role ?? membership.role;
  const nextStatus = payload.status ?? membership.status;
  const willNoLongerBeActiveAdmin =
    isCurrentlyActiveAdmin && (nextRole !== "Admin" || nextStatus !== "active");

  if (willNoLongerBeActiveAdmin) {
    const activeAdminCount = await Membership.countDocuments({
      organizationId,
      role: "Admin",
      status: "active",
    });
    if (activeAdminCount <= 1) {
      throw new AppError(
        "Cannot demote or suspend the only active Admin in the workspace",
        400
      );
    }
  }

  const before = {
    role: membership.role,
    departmentId: membership.departmentId,
    status: membership.status,
  };

  if (payload.role !== undefined) membership.role = payload.role;
  if (payload.departmentId !== undefined) membership.departmentId = payload.departmentId;
  if (payload.status !== undefined) membership.status = payload.status;
  await membership.save();

  await recordAuditLog({
    organizationId,
    actorId,
    action: "member.updated",
    entityType: "membership",
    entityId: membership._id,
    before,
    after: {
      role: membership.role,
      departmentId: membership.departmentId,
      status: membership.status,
    },
  });

  const populated = await Membership.findById(membership._id)
    .populate("userId", "name email profile status")
    .populate("departmentId", "name");

  return formatMember(populated);
}

module.exports = {
  listTeam,
  createInvitation,
  resendInvitation,
  revokeInvitation,
  previewInvitation,
  acceptInvitation,
  updateMember,
};
