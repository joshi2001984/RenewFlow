const nodemailer = require("nodemailer");
const env = require("./env");
const AppError = require("../utils/AppError");

let cachedTransporter = null;

function isSmtpConfigured() {
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
}

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  if (isSmtpConfigured()) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  } else if (env.nodeEnv === "production") {
    throw new AppError("SMTP email provider is not configured", 500);
  } else {
    cachedTransporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }

  return cachedTransporter;
}

async function sendEmail({ to, subject, text, html, attachments = [] }) {
  const transporter = getTransporter();
  const info = await transporter.sendMail({
    from: env.smtpFrom,
    to,
    subject,
    text,
    html,
    attachments,
  });

  if (!isSmtpConfigured() && env.nodeEnv === "development") {
    console.log(`[DEV EMAIL] To: ${to} | Subject: ${subject}`);
    console.log(text);
  }

  return info;
}

module.exports = {
  isSmtpConfigured,
  sendEmail,
};
