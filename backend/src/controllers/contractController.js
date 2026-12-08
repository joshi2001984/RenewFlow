const { sendSuccess } = require("../utils/apiResponse");
const contractService = require("../services/contractService");

async function meta(req, res) {
  const data = await contractService.getContractMeta(req.organizationId);
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Contract form options loaded",
  });
}

async function list(req, res) {
  const query = req.validated?.query || req.query;
  const result = await contractService.listContracts({
    organizationId: req.organizationId,
    query,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Contracts loaded",
  });
}

async function exportCsv(req, res) {
  const query = req.validated?.query || req.query;
  const csv = await contractService.exportContractsCsv({
    organizationId: req.organizationId,
    query,
  });

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="renewflow-contracts.csv"');
  return res.status(200).send(csv);
}

async function create(req, res) {
  const contract = await contractService.createContract({
    organizationId: req.organizationId,
    userId: req.user._id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 201,
    data: contract,
    message: "Contract created successfully",
  });
}

async function getOne(req, res) {
  const params = req.validated?.params || req.params;
  const detail = await contractService.getContractById({
    organizationId: req.organizationId,
    contractId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: detail,
    message: "Contract details loaded",
  });
}

async function update(req, res) {
  const params = req.validated?.params || req.params;
  const contract = await contractService.updateContract({
    organizationId: req.organizationId,
    userId: req.user._id,
    contractId: params.id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: contract,
    message: "Contract updated successfully",
  });
}

async function duplicate(req, res) {
  const params = req.validated?.params || req.params;
  const contract = await contractService.duplicateContract({
    organizationId: req.organizationId,
    userId: req.user._id,
    contractId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 201,
    data: contract,
    message: "Contract duplicated as draft",
  });
}

async function archive(req, res) {
  const params = req.validated?.params || req.params;
  const contract = await contractService.archiveContract({
    organizationId: req.organizationId,
    userId: req.user._id,
    contractId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: contract,
    message: "Contract archived successfully",
  });
}

async function removeDraft(req, res) {
  const params = req.validated?.params || req.params;
  await contractService.deleteDraftContract({
    organizationId: req.organizationId,
    userId: req.user._id,
    contractId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: "Draft contract deleted",
  });
}

async function bulkAction(req, res) {
  const result = await contractService.bulkActionContracts({
    organizationId: req.organizationId,
    userId: req.user._id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Bulk update completed",
  });
}

async function history(req, res) {
  const params = req.validated?.params || req.params;
  const data = await contractService.getContractHistory({
    organizationId: req.organizationId,
    contractId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Contract history loaded",
  });
}

async function importCsv(req, res) {
  const result = await contractService.importContractsCsv({
    organizationId: req.organizationId,
    userId: req.user._id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: result.preview ? 200 : result.errorCount === 0 ? 201 : 400,
    data: result,
    message: result.preview
      ? "CSV rows validated"
      : result.errorCount === 0
      ? `Imported ${result.createdCount} contracts`
      : "Fix CSV validation errors before importing",
  });
}

module.exports = {
  meta,
  list,
  exportCsv,
  create,
  getOne,
  update,
  duplicate,
  archive,
  removeDraft,
  bulkAction,
  history,
  importCsv,
};
