const Organization = require("../models/Organization");
const AppError = require("../utils/AppError");
const { triggerOrgReminderCycle } = require("./reminderService");

function formatOrganization(org) {
  return {
    id: org._id,
    name: org.name,
    industry: org.industry,
    size: org.size,
    currency: org.currency,
    timezone: org.timezone,
    onboardingCompleted: Boolean(org.onboardingCompleted),
    settings: org.settings,
    createdAt: org.createdAt,
    updatedAt: org.updatedAt,
  };
}

async function getCurrentOrganization(organizationId) {
  const org = await Organization.findById(organizationId);
  if (!org) {
    throw new AppError("Organization not found", 404);
  }
  return formatOrganization(org);
}

async function updateCurrentOrganization({ organizationId, payload }) {
  const org = await Organization.findById(organizationId);
  if (!org) {
    throw new AppError("Organization not found", 404);
  }

  if (payload.name !== undefined) org.name = payload.name;
  if (payload.industry !== undefined) org.industry = payload.industry;
  if (payload.size !== undefined) org.size = payload.size;
  if (payload.currency !== undefined) org.currency = payload.currency;
  if (payload.timezone !== undefined) org.timezone = payload.timezone;
  if (payload.onboardingCompleted !== undefined) {
    org.onboardingCompleted = payload.onboardingCompleted;
  }

  if (payload.settings) {
    org.settings = {
      reminderDays: payload.settings.reminderDays ?? org.settings?.reminderDays ?? [90, 60, 30],
      urgentNoticeDays:
        payload.settings.urgentNoticeDays ?? org.settings?.urgentNoticeDays ?? 7,
      slackWebhookUrl:
        payload.settings.slackWebhookUrl !== undefined
          ? payload.settings.slackWebhookUrl
          : org.settings?.slackWebhookUrl || "",
      teamsWebhookUrl:
        payload.settings.teamsWebhookUrl !== undefined
          ? payload.settings.teamsWebhookUrl
          : org.settings?.teamsWebhookUrl || "",
    };
  }

  await org.save();

  if (
    payload.settings &&
    (payload.settings.reminderDays !== undefined ||
      payload.settings.urgentNoticeDays !== undefined)
  ) {
    triggerOrgReminderCycle(organizationId);
  }

  return formatOrganization(org);
}

module.exports = {
  formatOrganization,
  getCurrentOrganization,
  updateCurrentOrganization,
};
