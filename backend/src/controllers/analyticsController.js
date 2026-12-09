const { sendSuccess } = require("../utils/apiResponse");
const analyticsService = require("../services/analyticsService");

async function summary(req, res) {
  const data = await analyticsService.getDashboardSummary(req.organizationId);

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Dashboard analytics summary loaded",
  });
}

async function spend(req, res) {
  const query = req.validated?.query || req.query;
  const data = await analyticsService.getSpendAnalytics(req.organizationId, query);

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Spend analytics loaded",
  });
}

async function renewals(req, res) {
  const query = req.validated?.query || req.query;
  const data = await analyticsService.getRenewalAnalytics(req.organizationId, query);

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Renewal analytics loaded",
  });
}

async function exportCsv(req, res) {
  const query = req.validated?.query || req.query;
  const csv = await analyticsService.exportAnalyticsCsv(req.organizationId, query);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="renewflow-analytics.csv"');
  return res.status(200).send(csv);
}

module.exports = {
  summary,
  spend,
  renewals,
  exportCsv,
};
