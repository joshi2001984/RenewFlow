const Contract = require("../models/Contract");
const Document = require("../models/Document");
const AppError = require("../utils/AppError");
const storage = require("../config/storage");
const { recordAuditLog } = require("./auditService");
const { recalculateContractRisk } = require("./contractService");

function formatDocument(doc) {
  return {
    id: doc._id,
    contractId: doc.contractId,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    size: doc.size,
    uploadedBy:
      doc.uploadedBy && doc.uploadedBy.name
        ? { id: doc.uploadedBy._id, name: doc.uploadedBy.name, email: doc.uploadedBy.email }
        : doc.uploadedBy,
    createdAt: doc.createdAt,
  };
}

async function listDocuments({ organizationId, contractId }) {
  const contract = await Contract.findOne({ _id: contractId, organizationId }).select("_id");
  if (!contract) {
    throw new AppError("Contract not found", 404);
  }

  const docs = await Document.find({ organizationId, contractId })
    .populate("uploadedBy", "name email")
    .sort({ createdAt: -1 });
  return docs.map(formatDocument);
}

async function uploadContractDocument({ organizationId, contractId, userId, file }) {
  if (!file) {
    throw new AppError("Please attach a PDF file", 400);
  }

  const contract = await Contract.findOne({ _id: contractId, organizationId });
  if (!contract) {
    throw new AppError("Contract not found", 404);
  }

  const { storageKey, size } = await storage.savePdfFile({
    organizationId,
    buffer: file.buffer,
  });

  const doc = await Document.create({
    organizationId,
    contractId,
    uploadedBy: userId,
    storageKey,
    originalName: file.originalname || "document.pdf",
    mimeType: "application/pdf",
    size,
  });

  await Promise.all([
    recordAuditLog({
      organizationId,
      actorId: userId,
      action: "document.uploaded",
      entityType: "contract",
      entityId: contractId,
      after: { documentId: doc._id, originalName: doc.originalName, size: doc.size },
    }),
    recalculateContractRisk(contractId, organizationId),
  ]);

  const populated = await Document.findById(doc._id).populate("uploadedBy", "name email");
  return formatDocument(populated);
}

async function getDocumentForDownload({ organizationId, documentId }) {
  const doc = await Document.findOne({ _id: documentId, organizationId });
  if (!doc) {
    throw new AppError("Document not found", 404);
  }

  const stream = storage.getFileReadStream(doc.storageKey);
  return { doc, stream };
}

async function deleteDocument({ organizationId, documentId, userId, role }) {
  const doc = await Document.findOne({ _id: documentId, organizationId });
  if (!doc) {
    throw new AppError("Document not found", 404);
  }

  const isManager = role === "Admin" || role === "Finance";
  const isUploader = String(doc.uploadedBy) === String(userId);
  if (!isManager && !isUploader) {
    throw new AppError("You do not have permission to delete this document", 403);
  }

  await storage.deleteFile(doc.storageKey);
  await Document.deleteOne({ _id: doc._id, organizationId });

  await Promise.all([
    recordAuditLog({
      organizationId,
      actorId: userId,
      action: "document.deleted",
      entityType: "contract",
      entityId: doc.contractId,
      before: { documentId: doc._id, originalName: doc.originalName },
    }),
    recalculateContractRisk(doc.contractId, organizationId),
  ]);
}

module.exports = {
  listDocuments,
  uploadContractDocument,
  getDocumentForDownload,
  deleteDocument,
};
