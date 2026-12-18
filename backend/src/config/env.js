const dotenv = require("dotenv");

dotenv.config();

const clientUrls = (process.env.CLIENT_URL || "http://localhost:3001")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);

const rawClientUrl = clientUrls[0] || "http://localhost:3001";
const rawCorsOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);

const nodeEnv = (process.env.NODE_ENV || "development").trim();
const defaultDevOrigins =
  nodeEnv === "development"
    ? [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
      ]
    : [];

const allowedOrigins = Array.from(
  new Set([...clientUrls, ...rawCorsOrigins, ...defaultDevOrigins].filter(Boolean))
);

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  mongodbUri: process.env.MONGODB_URI || "",
  clientUrl: rawClientUrl,
  allowedOrigins,
  jwtSecret: process.env.JWT_SECRET || "",
  storageProvider: process.env.STORAGE_PROVIDER || "local",
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpSecure: process.env.SMTP_SECURE === "true",
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  smtpFrom: process.env.SMTP_FROM || "RenewFlow <no-reply@renewflow.local>",
  platformAlertEmail: process.env.PLATFORM_ALERT_EMAIL || "",
  emailProviderApiKey: process.env.EMAIL_PROVIDER_API_KEY || "",
  reminderIntervalMinutes: Math.max(1, Number(process.env.REMINDER_INTERVAL_MINUTES) || 5),
};

module.exports = env;
