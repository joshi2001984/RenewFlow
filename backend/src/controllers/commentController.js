const { sendSuccess } = require("../utils/apiResponse");
const commentService = require("../services/commentService");

async function listForContract(req, res) {
  const params = req.validated?.params || req.params;
  const items = await commentService.listComments({
    organizationId: req.organizationId,
    contractId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: { items },
    message: "Comments loaded",
  });
}

async function create(req, res) {
  const params = req.validated?.params || req.params;
  const comment = await commentService.addComment({
    organizationId: req.organizationId,
    contractId: params.id,
    userId: req.user._id,
    body: req.body.body,
  });

  return sendSuccess(res, {
    statusCode: 201,
    data: comment,
    message: "Comment posted",
  });
}

module.exports = {
  listForContract,
  create,
};
