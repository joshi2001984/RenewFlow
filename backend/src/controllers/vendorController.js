const { sendSuccess } = require("../utils/apiResponse");
const vendorService = require("../services/vendorService");

async function list(req, res) {
  const query = req.validated?.query || req.query;
  const result = await vendorService.listVendors({
    organizationId: req.organizationId,
    query,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Vendors loaded",
  });
}

async function exportCsv(req, res) {
  const query = req.validated?.query || req.query;
  const csv = await vendorService.exportVendorsCsv({
    organizationId: req.organizationId,
    query,
  });

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="renewflow-vendors.csv"');
  return res.status(200).send(csv);
}

async function create(req, res) {
  const vendor = await vendorService.createVendor({
    organizationId: req.organizationId,
    userId: req.user._id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 201,
    data: vendor,
    message: "Vendor created successfully",
  });
}

async function getOne(req, res) {
  const params = req.validated?.params || req.params;
  const detail = await vendorService.getVendorById({
    organizationId: req.organizationId,
    vendorId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: detail,
    message: "Vendor details loaded",
  });
}

async function update(req, res) {
  const params = req.validated?.params || req.params;
  const vendor = await vendorService.updateVendor({
    organizationId: req.organizationId,
    userId: req.user._id,
    vendorId: params.id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: vendor,
    message: "Vendor updated successfully",
  });
}

async function archive(req, res) {
  const params = req.validated?.params || req.params;
  const vendor = await vendorService.archiveVendor({
    organizationId: req.organizationId,
    userId: req.user._id,
    vendorId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: vendor,
    message: "Vendor archived successfully",
  });
}

module.exports = {
  list,
  exportCsv,
  create,
  getOne,
  update,
  archive,
};
