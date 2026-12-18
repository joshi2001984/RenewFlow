const { sendSuccess } = require("../utils/apiResponse");
const reminderService = require("../services/reminderService");

async function listJobs(req, res) {
  const { status, page, limit } = req.validated?.query || req.query;
  const result = await reminderService.listReminderJobs({
    organizationId: req.organizationId,
    status,
    page,
    limit,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Reminder jobs loaded",
  });
}

async function runNow(req, res) {
  const result = await reminderService.runReminderCycle({
    organizationId: req.organizationId,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Reminder cycle executed",
  });
}

module.exports = {
  listJobs,
  runNow,
};
