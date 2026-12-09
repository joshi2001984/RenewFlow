const env = require("../config/env");
const { AUTH_COOKIE_NAME } = require("../middleware/auth");
const { sendSuccess } = require("../utils/apiResponse");
const teamService = require("../services/teamService");

function getCookieOpts(maxAgeMs) {
  const isProd = env.nodeEnv === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
    ...(typeof maxAgeMs === "number" ? { maxAge: maxAgeMs } : {}),
  };
}

async function listMembers(req, res) {
  const data = await teamService.listTeam({
    organizationId: req.organizationId,
    role: req.role,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Workspace team loaded",
  });
}

async function createInvite(req, res) {
  const result = await teamService.createInvitation({
    organizationId: req.organizationId,
    actorUser: req.user,
    organization: req.organization,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 201,
    data: result,
    message: "Team invitation created and sent",
  });
}

async function resendInvite(req, res) {
  const params = req.validated?.params || req.params;
  const result = await teamService.resendInvitation({
    organizationId: req.organizationId,
    actorUser: req.user,
    organization: req.organization,
    invitationId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Invitation resent",
  });
}

async function revokeInvite(req, res) {
  const params = req.validated?.params || req.params;
  await teamService.revokeInvitation({
    organizationId: req.organizationId,
    actorId: req.user._id,
    invitationId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: "Invitation revoked",
  });
}

async function previewInvite(req, res) {
  const data = await teamService.previewInvitation(req.query.token);
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Invitation details loaded",
  });
}

async function acceptInvite(req, res) {
  const { token, maxAgeMs, session } = await teamService.acceptInvitation(req.body);
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOpts(maxAgeMs));

  return sendSuccess(res, {
    statusCode: 200,
    data: session,
    message: "Invitation accepted and workspace activated",
  });
}

async function updateMember(req, res) {
  const params = req.validated?.params || req.params;
  const member = await teamService.updateMember({
    organizationId: req.organizationId,
    actorId: req.user._id,
    memberId: params.id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: member,
    message: "Member updated successfully",
  });
}

module.exports = {
  listMembers,
  createInvite,
  resendInvite,
  revokeInvite,
  previewInvite,
  acceptInvite,
  updateMember,
};
