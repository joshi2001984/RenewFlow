const env = require("../config/env");
const Organization = require("../models/Organization");
const AppError = require("../utils/AppError");

function isValidWebhookUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === "https:") return true;
    if (
      parsed.protocol === "http:" &&
      env.nodeEnv !== "production" &&
      ["localhost", "127.0.0.1"].includes(parsed.hostname)
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function resolveThemeColor(severity) {
  switch (severity) {
    case "critical":
    case "urgent":
      return "E11D48";
    case "warning":
      return "F59E0B";
    case "success":
      return "10B981";
    default:
      return "6366F1";
  }
}

function buildSlackPayload({ organizationName, title, message, deepLink }) {
  const baseUrl = (env.clientUrl || "http://localhost:3000").replace(/\/$/, "");
  const fullLink = deepLink ? `${baseUrl}${deepLink.startsWith("/") ? deepLink : `/${deepLink}`}` : baseUrl;

  return {
    text: `[RenewFlow • ${organizationName}] ${title}\n${message}\n${fullLink}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: `RenewFlow: ${title}`.slice(0, 150) },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Workspace:* ${organizationName}\n${message}`,
        },
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Open in RenewFlow" },
            url: fullLink,
          },
        ],
      },
    ],
  };
}

function buildTeamsPayload({ organizationName, title, message, severity, deepLink }) {
  const baseUrl = (env.clientUrl || "http://localhost:3000").replace(/\/$/, "");
  const fullLink = deepLink ? `${baseUrl}${deepLink.startsWith("/") ? deepLink : `/${deepLink}`}` : baseUrl;

  return {
    "@type": "MessageCard",
    "@context": "https://schema.org/extensions",
    summary: title,
    themeColor: resolveThemeColor(severity),
    title: `${title} — ${organizationName}`,
    text: message,
    potentialAction: [
      {
        "@type": "OpenUri",
        name: "Open in RenewFlow",
        targets: [{ os: "default", uri: fullLink }],
      },
    ],
  };
}

async function postJsonWebhook(url, body) {
  if (!isValidWebhookUrl(url)) {
    throw new AppError("Invalid webhook URL", 400);
  }
  const res = await fetch(url.trim(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`Webhook responded with HTTP ${res.status}`);
  }
}

async function sendWorkspaceWebhooks({
  organizationId,
  organizationName = "",
  title,
  message,
  severity = "info",
  deepLink = "/notifications",
}) {
  try {
    const org = await Organization.findById(organizationId).select("name settings");
    if (!org) return { sentCount: 0 };

    const slackUrl = (org.settings?.slackWebhookUrl || "").trim();
    const teamsUrl = (org.settings?.teamsWebhookUrl || "").trim();
    if (!slackUrl && !teamsUrl) return { sentCount: 0 };

    const orgLabel = organizationName || org.name || "RenewFlow Workspace";
    const tasks = [];

    if (slackUrl) {
      tasks.push(
        postJsonWebhook(
          slackUrl,
          buildSlackPayload({ organizationName: orgLabel, title, message, deepLink })
        )
      );
    }
    if (teamsUrl) {
      tasks.push(
        postJsonWebhook(
          teamsUrl,
          buildTeamsPayload({
            organizationName: orgLabel,
            title,
            message,
            severity,
            deepLink,
          })
        )
      );
    }

    const results = await Promise.allSettled(tasks);
    let sentCount = 0;
    for (const r of results) {
      if (r.status === "fulfilled") sentCount += 1;
      else console.error("[Workspace Webhook Warning]", r.reason?.message || r.reason);
    }
    return { sentCount };
  } catch (err) {
    console.error("[Workspace Webhook Warning]", err.message || err);
    return { sentCount: 0 };
  }
}

async function testWorkspaceWebhook({ organizationId, channel, webhookUrl }) {
  const org = await Organization.findById(organizationId).select("name settings");
  if (!org) {
    throw new AppError("Organization not found", 404);
  }

  const savedUrl =
    channel === "slack"
      ? org.settings?.slackWebhookUrl || ""
      : org.settings?.teamsWebhookUrl || "";
  const targetUrl = (webhookUrl !== undefined ? webhookUrl : savedUrl).trim();

  if (!targetUrl) {
    throw new AppError(`Enter or save a ${channel === "slack" ? "Slack" : "Microsoft Teams"} webhook URL first`, 400);
  }
  if (!isValidWebhookUrl(targetUrl)) {
    throw new AppError("Webhook URL must be a valid https:// URL", 400);
  }

  const payload =
    channel === "slack"
      ? buildSlackPayload({
          organizationName: org.name,
          title: "Test Webhook Connected",
          message: "Your RenewFlow workspace is connected to receive renewal, approval, and security alerts here.",
          deepLink: "/settings",
        })
      : buildTeamsPayload({
          organizationName: org.name,
          title: "Test Webhook Connected",
          message: "Your RenewFlow workspace is connected to receive renewal, approval, and security alerts here.",
          severity: "success",
          deepLink: "/settings",
        });

  try {
    await postJsonWebhook(targetUrl, payload);
  } catch (err) {
    throw new AppError(`Webhook delivery failed: ${err.message || "Request error"}`, 502);
  }

  return { channel, delivered: true };
}

module.exports = {
  isValidWebhookUrl,
  sendWorkspaceWebhooks,
  testWorkspaceWebhook,
};
