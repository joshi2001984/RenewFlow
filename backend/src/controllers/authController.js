const env = require("../config/env");
const { AUTH_COOKIE_NAME } = require("../middleware/auth");
const { sendSuccess } = require("../utils/apiResponse");
const authService = require("../services/authService");

function getAuthCookieOptions(maxAgeMs) {
  const isProd = env.nodeEnv === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
    ...(typeof maxAgeMs === "number" ? { maxAge: maxAgeMs } : {}),
  };
}

async function register(req, res) {
  const registration = await authService.registerUser(req.body);

  return sendSuccess(res, {
    statusCode: 201,
    data: registration,
    message:
      "Workspace created. Please verify your email with the 6-digit OTP sent to your inbox.",
  });
}

async function verifyEmail(req, res) {
  const { token, maxAgeMs, session } = await authService.verifyRegistrationEmail(req.body);
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(maxAgeMs));

  return sendSuccess(res, {
    statusCode: 200,
    data: session,
    message: "Email verified and workspace activated successfully",
  });
}

async function resendVerificationOtp(req, res) {
  const meta = await authService.resendVerificationOtp(req.body);

  return sendSuccess(res, {
    statusCode: 200,
    data: meta,
    message:
      "If an unverified account with that email exists, a new 6-digit verification OTP has been sent.",
  });
}

async function login(req, res) {
  const { token, maxAgeMs, session } = await authService.loginUser(req.body);
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(maxAgeMs));

  return sendSuccess(res, {
    statusCode: 200,
    data: session,
    message: "Logged in successfully",
  });
}

async function logout(req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getAuthCookieOptions());

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: "Logged out successfully",
  });
}

async function forgotPassword(req, res) {
  const meta = await authService.requestPasswordReset(req.body);

  return sendSuccess(res, {
    statusCode: 200,
    data: meta,
    message:
      "If an account with that email exists, a 6-digit password reset OTP has been sent.",
  });
}

async function resetPassword(req, res) {
  await authService.resetPasswordWithOtp(req.body);

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: "Password reset successfully. You can now log in.",
  });
}

async function me(req, res) {
  const session = await authService.getCurrentSession({
    user: req.user,
    organization: req.organization,
    membership: req.membership,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: session,
    message: "Current session loaded",
  });
}

async function switchOrganization(req, res) {
  const { token, maxAgeMs, session } = await authService.switchOrganization({
    user: req.user,
    organizationId: req.body.organizationId,
  });
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(maxAgeMs));

  return sendSuccess(res, {
    statusCode: 200,
    data: session,
    message: "Switched active workspace",
  });
}

async function updateProfile(req, res) {
  const user = await authService.updateMyProfile({
    userId: req.user._id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: user,
    message: "Profile updated successfully",
  });
}

async function changePassword(req, res) {
  await authService.changeMyPassword({
    userId: req.user._id,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: "Password changed successfully",
  });
}

module.exports = {
  register,
  verifyEmail,
  resendVerificationOtp,
  login,
  logout,
  forgotPassword,
  resetPassword,
  me,
  switchOrganization,
  updateProfile,
  changePassword,
};
