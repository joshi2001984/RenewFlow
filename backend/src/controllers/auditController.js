const { sendSuccess } = require("../utils/apiResponse");
const auditQueryService = require("../services/auditQueryService");

async function list(req, res) {
  const query = req.validated?.query || req.query;
  const data = await auditQueryService.listAuditLogs({
    organizationId: req.organizationId,
    query,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Audit logs loaded",
  });
}

module.exports = {
  list,
};
