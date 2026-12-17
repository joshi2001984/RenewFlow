const { sendSuccess } = require("../utils/apiResponse");
const organizationService = require("../services/organizationService");
const webhookService = require("../services/webhookService");

async function getCurrent(req, res) {
  const organization = await organizationService.getCurrentOrganization(req.organizationId);

  return sendSuccess(res, {
    statusCode: 200,
    data: organization,
    message: "Current workspace loaded",
  });
}

async function updateCurrent(req, res) {
  const organization = await organizationService.updateCurrentOrganization({
    organizationId: req.organizationId,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: organization,
    message: "Workspace settings updated",
  });
}

async function testWebhook(req, res) {
  const result = await webhookService.testWorkspaceWebhook({
    organizationId: req.organizationId,
    channel: req.body.channel,
    webhookUrl: req.body.webhookUrl,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Test webhook sent",
  });
}

module.exports = {
  getCurrent,
  updateCurrent,
  testWebhook,
};
