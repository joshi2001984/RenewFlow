const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const { sendEmail } = require("../config/email");
const {
  buildPasswordResetOtpEmail,
  buildVerifyRegistrationOtpEmail,
  buildWelcomeSecurityEmail,
  buildPlatformNewWorkspaceAlertEmail,
  buildEmployeePasswordResetAdminAlertEmail,
} = require("../utils/emailTemplates");
const { createNotification } = require("./notificationService");
const { recordAuditLog } = require("./auditService");
const { sendWorkspaceWebhooks } = require("./webhookService");
const User = require("../models/User");
const Organization = require("../models/Organization");
const Membership = require("../models/Membership");
const Otp = require("../models/Otp");
const AppError = require("../utils/AppError");

const SALT_ROUNDS = 12;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

function hashOtp(email, purpose, otp) {
  return crypto
    .createHmac("sha256", env.jwtSecret || "dev_otp_secret")
    .update(`${email}:${purpose}:${otp}`)
    .digest("hex");
}

function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    status: user.status,
    emailVerified: Boolean(user.emailVerified),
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
    onboardingCompleted: Boolean(org.onboardingCompleted),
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

async function createAndSendOtp({ user, purpose, buildEmail }) {
  const normalizedEmail = user.email.trim().toLowerCase();
  const expiresInSeconds = OTP_EXPIRY_MINUTES * 60;
  const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);
  const otp = String(crypto.randomInt(100000, 1000000));

  await Otp.updateMany(
    { userId: user._id, purpose, usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  const otpRecord = await Otp.create({
    userId: user._id,
    email: normalizedEmail,
    purpose,
    otpHash: hashOtp(normalizedEmail, purpose, otp),
    expiresAt,
  });

  try {
    const emailPayload = buildEmail(otp, OTP_EXPIRY_MINUTES);
    await sendEmail({
      to: user.email,
      ...emailPayload,
    });
  } catch (err) {
    await Otp.deleteOne({ _id: otpRecord._id });
    throw err;
  }

  return { expiresInSeconds, expiresAt: expiresAt.toISOString() };
}

async function verifyAndConsumeOtp({ email, otp, purpose }) {
  const normalizedEmail = email.trim().toLowerCase();
  const record = await Otp.findOne({
    email: normalizedEmail,
    purpose,
    usedAt: null,
  }).sort({ createdAt: -1 });

  if (!record || record.expiresAt <= new Date()) {
    throw new AppError("Invalid or expired OTP", 400);
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    record.usedAt = new Date();
    await record.save();
    throw new AppError("Too many incorrect OTP attempts. Request a new OTP.", 429);
  }

  const expectedBuf = Buffer.from(record.otpHash, "hex");
  const candidateBuf = Buffer.from(
    hashOtp(normalizedEmail, purpose, otp.trim()),
    "hex"
  );
  const matches =
    expectedBuf.length === candidateBuf.length &&
    crypto.timingSafeEqual(expectedBuf, candidateBuf);

  if (!matches) {
    record.attempts += 1;
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      record.usedAt = new Date();
    }
    await record.save();
    throw new AppError("Invalid or expired OTP", 400);
  }

  await Otp.updateMany(
    { userId: record.userId, purpose, usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  return record;
}

async function sendPostVerificationNotifications({ user, organization }) {
  const jobs = [
    sendEmail({
      to: user.email,
      ...buildWelcomeSecurityEmail({
        name: user.name,
        company: organization.name,
        email: user.email,
      }),
    }),
  ];

  if (env.platformAlertEmail && env.platformAlertEmail.trim()) {
    jobs.push(
      sendEmail({
        to: env.platformAlertEmail.trim(),
        ...buildPlatformNewWorkspaceAlertEmail({
          name: user.name,
          email: user.email,
          company: organization.name,
          createdAt: user.emailVerifiedAt || new Date(),
        }),
      })
    );
  }

  const results = await Promise.allSettled(jobs);
  for (const res of results) {
    if (res.status === "rejected") {
      console.error("[Email Notification Warning]", res.reason?.message || res.reason);
    }
  }
}

async function registerUser({ name, email, company, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    if (!existingUser.emailVerified) {
      throw new AppError(
        "An account with this email is pending verification. Please verify your email or request a new OTP.",
        409,
        [{ field: "email", code: "EMAIL_NOT_VERIFIED", message: "Pending email verification" }]
      );
    }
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
      emailVerified: false,
      emailVerifiedAt: null,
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

    const otpMeta = await createAndSendOtp({
      user,
      purpose: "email_verification",
      buildEmail: (otp, expiryMinutes) =>
        buildVerifyRegistrationOtpEmail({
          name: user.name,
          company: organization.name,
          otp,
          expiryMinutes,
        }),
    });

    return {
      email: user.email,
      company: organization.name,
      verificationRequired: true,
      ...otpMeta,
    };
  } catch (err) {
    await Promise.allSettled([
      user ? Otp.deleteMany({ userId: user._id }) : Promise.resolve(),
      membership ? Membership.deleteOne({ _id: membership._id }) : Promise.resolve(),
      organization ? Organization.deleteOne({ _id: organization._id }) : Promise.resolve(),
      user ? User.deleteOne({ _id: user._id }) : Promise.resolve(),
    ]);
    throw err;
  }
}

async function verifyRegistrationEmail({ email, otp }) {
  const record = await verifyAndConsumeOtp({
    email,
    otp,
    purpose: "email_verification",
  });

  const user = await User.findById(record.userId);
  if (!user || user.status !== "active") {
    throw new AppError("Account is unavailable for verification", 400);
  }

  const firstVerification = !user.emailVerified;
  if (firstVerification) {
    user.emailVerified = true;
    user.emailVerifiedAt = new Date();
    await user.save();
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
  if (firstVerification) {
    await sendPostVerificationNotifications({
      user,
      organization: primaryMembership.organizationId,
    });
  }

  const { token, maxAgeMs } = signAuthToken({
    userId: user._id,
    organizationId: primaryMembership.organizationId._id,
    rememberMe: false,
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

async function resendVerificationOtp({ email }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  const expiresInSeconds = OTP_EXPIRY_MINUTES * 60;
  const fallbackExpiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();

  if (!user || user.status !== "active" || user.emailVerified) {
    return { expiresInSeconds, expiresAt: fallbackExpiresAt };
  }

  const membership = await Membership.findOne({
    userId: user._id,
    status: "active",
  })
    .sort({ createdAt: 1 })
    .populate("organizationId");

  const companyName = membership?.organizationId?.name || "your workspace";

  return createAndSendOtp({
    user,
    purpose: "email_verification",
    buildEmail: (otp, expiryMinutes) =>
      buildVerifyRegistrationOtpEmail({
        name: user.name,
        company: companyName,
        otp,
        expiryMinutes,
      }),
  });
}

async function loginUser({ email, password, rememberMe = false }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");

  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError("Invalid email or password", 401);
  }

  if (user.status !== "active") {
    throw new AppError("Your user account is suspended", 403);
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

async function notifyWorkspaceAdminsOfMemberPasswordReset({ user, eventType }) {
  try {
    const memberMemberships = await Membership.find({
      userId: user._id,
      status: "active",
    }).populate("organizationId", "name");

    const nonAdminMemberships = memberMemberships.filter(
      (m) => m.organizationId && m.role !== "Admin"
    );
    if (nonAdminMemberships.length === 0) return;

    const isCompleted = eventType === "completed";
    const action = isCompleted
      ? "security.password_reset_completed"
      : "security.password_reset_requested";
    const title = isCompleted
      ? `Security alert: ${user.name} reset their password`
      : `Security alert: ${user.name} requested a password reset`;
    const timestamp = new Date();
    const jobs = [];

    for (const memberMembership of nonAdminMemberships) {
      const org = memberMembership.organizationId;

      jobs.push(
        recordAuditLog({
          organizationId: org._id,
          actorId: user._id,
          action,
          entityType: "membership",
          entityId: memberMembership._id,
          after: {
            email: user.email,
            role: memberMembership.role,
            event: eventType,
          },
        })
      );

      const adminMemberships = await Membership.find({
        organizationId: org._id,
        role: "Admin",
        status: "active",
      }).populate("userId", "name email status");

      const message = `${user.name} (${user.email}, role: ${memberMembership.role}) ${
        isCompleted
          ? "completed a self-service password reset"
          : "submitted a Forgot Password (OTP) request"
      }. Review in Team if this was unexpected.`;

      jobs.push(
        sendWorkspaceWebhooks({
          organizationId: org._id,
          organizationName: org.name,
          title,
          message,
          severity: "critical",
          deepLink: "/team",
        })
      );

      for (const adminMembership of adminMemberships) {
        const adminUser = adminMembership.userId;
        if (!adminUser || adminUser.status !== "active") continue;

        jobs.push(
          createNotification({
            organizationId: org._id,
            userId: adminUser._id,
            type: "security_alert",
            category: "security",
            title,
            message,
            relatedType: "membership",
            relatedId: memberMembership._id,
            deepLink: "/team",
          })
        );

        jobs.push(
          sendEmail({
            to: adminUser.email,
            ...buildEmployeePasswordResetAdminAlertEmail({
              adminName: adminUser.name,
              employeeName: user.name,
              employeeEmail: user.email,
              role: memberMembership.role,
              organizationName: org.name,
              eventType,
              timestamp,
            }),
          })
        );
      }
    }

    const results = await Promise.allSettled(jobs);
    for (const res of results) {
      if (res.status === "rejected") {
        console.error("[Admin Security Alert Warning]", res.reason?.message || res.reason);
      }
    }
  } catch (err) {
    console.error("[Admin Security Alert Warning]", err.message || err);
  }
}

async function requestPasswordReset({ email }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  const expiresInSeconds = OTP_EXPIRY_MINUTES * 60;
  const fallbackExpiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();

  if (!user || user.status !== "active") {
    return { expiresInSeconds, expiresAt: fallbackExpiresAt };
  }

  const otpMeta = await createAndSendOtp({
    user,
    purpose: "password_reset",
    buildEmail: (otp, expiryMinutes) =>
      buildPasswordResetOtpEmail({
        name: user.name,
        otp,
        expiryMinutes,
      }),
  });

  await notifyWorkspaceAdminsOfMemberPasswordReset({
    user,
    eventType: "requested",
  });

  return otpMeta;
}

async function resetPasswordWithOtp({ email, otp, newPassword }) {
  const record = await verifyAndConsumeOtp({
    email,
    otp,
    purpose: "password_reset",
  });

  const user = await User.findById(record.userId);
  if (!user || user.status !== "active") {
    throw new AppError("Account is unavailable for password reset", 400);
  }

  user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  if (!user.emailVerified) {
    user.emailVerified = true;
    user.emailVerifiedAt = new Date();
  }
  await user.save();

  await notifyWorkspaceAdminsOfMemberPasswordReset({
    user,
    eventType: "completed",
  });
}

async function switchOrganization({ user, organizationId }) {
  const membership = await Membership.findOne({
    userId: user._id,
    organizationId,
    status: "active",
  }).populate("organizationId");

  if (!membership || !membership.organizationId) {
    throw new AppError("You do not have active membership in that workspace", 403);
  }

  const memberships = await Membership.find({
    userId: user._id,
    status: "active",
  })
    .sort({ createdAt: 1 })
    .populate("organizationId");

  const { token, maxAgeMs } = signAuthToken({
    userId: user._id,
    organizationId: membership.organizationId._id,
    rememberMe: false,
  });

  return {
    token,
    maxAgeMs,
    session: {
      user: formatUser(user),
      organization: formatOrganization(membership.organizationId),
      role: membership.role,
      memberships: memberships.filter((m) => m.organizationId).map(formatMembership),
    },
  };
}

async function updateMyProfile({ userId, payload }) {
  const user = await User.findById(userId);
  if (!user || user.status !== "active") {
    throw new AppError("User account not found", 404);
  }

  if (payload.name !== undefined) user.name = payload.name.trim();
  user.profile = {
    jobTitle:
      payload.jobTitle !== undefined ? payload.jobTitle.trim() : user.profile?.jobTitle || "",
    phone: payload.phone !== undefined ? payload.phone.trim() : user.profile?.phone || "",
  };
  await user.save();

  return formatUser(user);
}

async function changeMyPassword({ userId, currentPassword, newPassword }) {
  const user = await User.findById(userId).select("+passwordHash");
  if (!user || user.status !== "active") {
    throw new AppError("User account not found", 404);
  }

  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) {
    throw new AppError("Current password is incorrect", 400, [
      { field: "currentPassword", message: "Current password is incorrect" },
    ]);
  }

  user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await user.save();
}

module.exports = {
  formatUser,
  formatOrganization,
  formatMembership,
  signAuthToken,
  registerUser,
  verifyRegistrationEmail,
  resendVerificationOtp,
  loginUser,
  getCurrentSession,
  requestPasswordReset,
  resetPasswordWithOtp,
  switchOrganization,
  updateMyProfile,
  changeMyPassword,
};
