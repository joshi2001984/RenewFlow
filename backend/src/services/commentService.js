const Contract = require("../models/Contract");
const Comment = require("../models/Comment");
const AppError = require("../utils/AppError");
const { recordAuditLog } = require("./auditService");

function formatComment(comment) {
  return {
    id: comment._id,
    contractId: comment.contractId,
    body: comment.body,
    user:
      comment.userId && comment.userId.name
        ? { id: comment.userId._id, name: comment.userId.name, email: comment.userId.email }
        : null,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

async function listComments({ organizationId, contractId }) {
  const contract = await Contract.findOne({ _id: contractId, organizationId }).select("_id");
  if (!contract) {
    throw new AppError("Contract not found", 404);
  }

  const items = await Comment.find({ organizationId, contractId })
    .populate("userId", "name email")
    .sort({ createdAt: 1 });
  return items.map(formatComment);
}

async function addComment({ organizationId, contractId, userId, body }) {
  const contract = await Contract.findOne({ _id: contractId, organizationId }).select("_id");
  if (!contract) {
    throw new AppError("Contract not found", 404);
  }

  const comment = await Comment.create({
    organizationId,
    contractId,
    userId,
    body: body.trim(),
  });

  await recordAuditLog({
    organizationId,
    actorId: userId,
    action: "comment.added",
    entityType: "contract",
    entityId: contractId,
    after: { commentId: comment._id },
  });

  const populated = await Comment.findById(comment._id).populate("userId", "name email");
  return formatComment(populated);
}

module.exports = {
  listComments,
  addComment,
};
