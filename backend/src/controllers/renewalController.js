const { sendSuccess } = require("../utils/apiResponse");
const renewalService = require("../services/renewalService");

async function listRenewals(req, res) {
  const query = req.validated?.query || req.query;
  const data = await renewalService.listRenewals({
    organizationId: req.organizationId,
    query,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Renewals loaded",
  });
}

async function submitForContract(req, res) {
  const params = req.validated?.params || req.params;
  const request = await renewalService.createOrSubmitRenewalRequest({
    organizationId: req.organizationId,
    contractId: params.id,
    userId: req.user._id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: request.status === "draft" ? 200 : 201,
    data: request,
    message:
      request.status === "draft"
        ? "Renewal review draft saved"
        : "Renewal request submitted for approval",
  });
}

async function listRequests(req, res) {
  const query = req.validated?.query || req.query;
  const data = await renewalService.listApprovalRequests({
    organizationId: req.organizationId,
    query,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Approval requests loaded",
  });
}

async function getRequest(req, res) {
  const params = req.validated?.params || req.params;
  const request = await renewalService.getRenewalRequestById({
    organizationId: req.organizationId,
    requestId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: request,
    message: "Renewal request loaded",
  });
}

async function approve(req, res) {
  const params = req.validated?.params || req.params;
  const request = await renewalService.approveRequest({
    organizationId: req.organizationId,
    requestId: params.id,
    actorId: req.user._id,
    comment: req.body.comment,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: request,
    message: "Renewal request approved",
  });
}

async function reject(req, res) {
  const params = req.validated?.params || req.params;
  const request = await renewalService.rejectRequest({
    organizationId: req.organizationId,
    requestId: params.id,
    actorId: req.user._id,
    reason: req.body.reason,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: request,
    message: "Renewal request rejected",
  });
}

async function requestChanges(req, res) {
  const params = req.validated?.params || req.params;
  const request = await renewalService.requestChanges({
    organizationId: req.organizationId,
    requestId: params.id,
    actorId: req.user._id,
    comment: req.body.comment,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: request,
    message: "Changes requested from submitter",
  });
}

async function resubmit(req, res) {
  const params = req.validated?.params || req.params;
  const request = await renewalService.resubmitRequest({
    organizationId: req.organizationId,
    requestId: params.id,
    actorId: req.user._id,
    role: req.role,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: request,
    message: "Renewal request resubmitted for approval",
  });
}

async function complete(req, res) {
  const params = req.validated?.params || req.params;
  const request = await renewalService.completeRequest({
    organizationId: req.organizationId,
    requestId: params.id,
    actorId: req.user._id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: request,
    message: "Approved renewal decision applied to contract",
  });
}

module.exports = {
  listRenewals,
  submitForContract,
  listRequests,
  getRequest,
  approve,
  reject,
  requestChanges,
  resubmit,
  complete,
};
