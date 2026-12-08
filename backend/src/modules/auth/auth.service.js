const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const env = require("../../config/env");
const User = require("../../models/User.model");
const Organization = require("../../models/Organization.model");
const Membership = require("../../models/Membership.model");
const AppError = require("../../utils/AppError");

const SALT_ROUNDS = 12;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    status: user.status,
    profile: user.profile || {},
    createdAt: user.createdAt,
  };
}

function formatOrganization(org) {
  return {
    id: org._id,
    name: org.name,
    industry: org.industry,
    size: org.size,
    currency: org.currency,
    timezone: org.timezone,
    settings: org.settings,
  };
}

function formatMembership(membership) {
  const org = membership.organizationId;
  return {
    id: membership._id,
    role: membership.role,
    status: membership.status,
    organizationId: org?._id || membership.organizationId,
    organization: org && org.name ? formatOrganization(org) : undefined,
  };
}

function signAuthToken({ userId, organizationId, rememberMe = false }) {
  if (!env.jwtSecret) {
    throw new AppError("Server JWT configuration missing", 500);
  }

  const expiresIn = rememberMe ? "30d" : "7d";
  const maxAgeMs = rememberMe ? THIRTY_DAYS_MS : SEVEN_DAYS_MS;

  const token = jwt.sign(
    {
      sub: String(userId),
      orgId: String(organizationId),
    },
    env.jwtSecret,
    { expiresIn }
  );

  return { token, maxAgeMs };
}

async function registerUser({ name, email, company, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError("An account with this email already exists", 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  let user = null;
  let organization = null;
  let membership = null;

  try {
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    organization = await Organization.create({
      name: company.trim(),
    });

    membership = await Membership.create({
      organizationId: organization._id,
      userId: user._id,
      role: "Admin",
      status: "active",
    });
  } catch (err) {
    await Promise.allSettled([
      membership ? Membership.deleteOne({ _id: membership._id }) : Promise.resolve(),
      organization ? Organization.deleteOne({ _id: organization._id }) : Promise.resolve(),
      user ? User.deleteOne({ _id: user._id }) : Promise.resolve(),
    ]);
    throw err;
  }

  const { token, maxAgeMs } = signAuthToken({
    userId: user._id,
    organizationId: organization._id,
    rememberMe: false,
  });

  const formattedOrg = formatOrganization(organization);
  return {
    token,
    maxAgeMs,
    session: {
      user: formatUser(user),
      organization: formattedOrg,
      role: membership.role,
      memberships: [
        {
          id: membership._id,
          role: membership.role,
          status: membership.status,
          organizationId: organization._id,
          organization: formattedOrg,
        },
      ],
    },
  };
}

async function loginUser({ email, password, rememberMe = false }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");

  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  if (user.status !== "active") {
    throw new AppError("Your user account is suspended", 403);
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError("Invalid email or password", 401);
  }

  const memberships = await Membership.find({
    userId: user._id,
    status: "active",
  })
    .sort({ createdAt: 1 })
    .populate("organizationId");

  const activeMemberships = memberships.filter((m) => m.organizationId);
  if (activeMemberships.length === 0) {
    throw new AppError("No active workspace membership found for this account", 403);
  }

  const primaryMembership = activeMemberships[0];
  const { token, maxAgeMs } = signAuthToken({
    userId: user._id,
    organizationId: primaryMembership.organizationId._id,
    rememberMe,
  });

  return {
    token,
    maxAgeMs,
    session: {
      user: formatUser(user),
      organization: formatOrganization(primaryMembership.organizationId),
      role: primaryMembership.role,
      memberships: activeMemberships.map(formatMembership),
    },
  };
}

async function getCurrentSession({ user, organization, membership }) {
  const memberships = await Membership.find({
    userId: user._id,
    status: "active",
  })
    .sort({ createdAt: 1 })
    .populate("organizationId");

  return {
    user: formatUser(user),
    organization: formatOrganization(organization),
    role: membership.role,
    memberships: memberships.filter((m) => m.organizationId).map(formatMembership),
  };
}

module.exports = {
  registerUser,
  loginUser,
  getCurrentSession,
};
