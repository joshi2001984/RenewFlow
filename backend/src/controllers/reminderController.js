const { sendSuccess } = require("../utils/apiResponse");
const reminderService = require("../services/reminderService");

async function listJobs(req, res) {
  const items = await reminderService.listReminderJobs({
    organizationId: req.organizationId,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: { items },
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
