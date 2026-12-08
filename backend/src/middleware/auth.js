const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const env = require("../config/env");
const User = require("../models/User.model");
const Membership = require("../models/Membership.model");
const AppError = require("../utils/AppError");

const AUTH_COOKIE_NAME = "renewflow_token";

async function authenticate(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    return next(new AppError("Authentication required", 401));
  }

  if (!env.jwtSecret) {
    return next(new AppError("Server JWT configuration missing", 500));
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    return next(err);
  }

  const user = await User.findById(payload.sub);
  if (!user || user.status !== "active") {
    return next(new AppError("Invalid or inactive user account", 401));
  }

  req.user = user;
  req.authPayload = payload;
  return next();
}

async function resolveOrganization(req, res, next) {
  const requestedOrgId = req.headers["x-organization-id"];
  const candidateOrgId = requestedOrgId || req.authPayload?.orgId;

  const query = {
    userId: req.user._id,
    status: "active",
  };

  if (candidateOrgId) {
    if (!mongoose.Types.ObjectId.isValid(String(candidateOrgId))) {
      return next(new AppError("Invalid organization identifier", 400));
    }
    query.organizationId = candidateOrgId;
  }

  const membership = await Membership.findOne(query)
    .sort({ createdAt: 1 })
    .populate("organizationId");

  if (!membership || !membership.organizationId) {
    return next(
      new AppError("No active organization membership found for this workspace", 403)
    );
  }

  req.membership = membership;
  req.organization = membership.organizationId;
  req.organizationId = membership.organizationId._id;
  req.role = membership.role;
  return next();
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.role || !allowedRoles.includes(req.role)) {
      return next(new AppError("You do not have permission to perform this action", 403));
    }
    return next();
  };
}

module.exports = {
  AUTH_COOKIE_NAME,
  authenticate,
  resolveOrganization,
  authorize,
};
