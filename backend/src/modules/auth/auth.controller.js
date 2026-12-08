const env = require("../../config/env");
const { AUTH_COOKIE_NAME } = require("../../middleware/auth");
const { sendSuccess } = require("../../utils/apiResponse");
const authService = require("./auth.service");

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
  const { token, maxAgeMs, session } = await authService.registerUser(req.body);
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(maxAgeMs));

  return sendSuccess(res, {
    statusCode: 201,
    data: session,
    message: "Account and workspace created successfully",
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

module.exports = {
  register,
  login,
  logout,
  me,
};
