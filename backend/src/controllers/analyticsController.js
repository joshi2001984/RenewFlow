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

module.exports = {
  summary,
};
