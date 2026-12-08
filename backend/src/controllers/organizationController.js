const { sendSuccess } = require("../utils/apiResponse");
const organizationService = require("../services/organizationService");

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

module.exports = {
  getCurrent,
  updateCurrent,
};
