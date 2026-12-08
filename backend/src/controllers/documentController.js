const { sendSuccess } = require("../utils/apiResponse");
const documentService = require("../services/documentService");

async function listForContract(req, res) {
  const params = req.validated?.params || req.params;
  const items = await documentService.listDocuments({
    organizationId: req.organizationId,
    contractId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: { items },
    message: "Documents loaded",
  });
}

async function upload(req, res) {
  const params = req.validated?.params || req.params;
  const doc = await documentService.uploadContractDocument({
    organizationId: req.organizationId,
    contractId: params.id,
    userId: req.user._id,
    file: req.file,
  });

  return sendSuccess(res, {
    statusCode: 201,
    data: doc,
    message: "PDF document uploaded",
  });
}

async function download(req, res) {
  const params = req.validated?.params || req.params;
  const { doc, stream } = await documentService.getDocumentForDownload({
    organizationId: req.organizationId,
    documentId: params.id,
  });

  const asAttachment = req.query.download === "1";
  const safeFileName = String(doc.originalName || "document.pdf").replace(/["\r\n]/g, "_");
  res.setHeader("Content-Type", doc.mimeType || "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `${asAttachment ? "attachment" : "inline"}; filename="${safeFileName}"`
  );
  return stream.pipe(res);
}

async function remove(req, res) {
  const params = req.validated?.params || req.params;
  await documentService.deleteDocument({
    organizationId: req.organizationId,
    documentId: params.id,
    userId: req.user._id,
    role: req.role,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: "Document deleted",
  });
}

module.exports = {
  listForContract,
  upload,
  download,
  remove,
};
