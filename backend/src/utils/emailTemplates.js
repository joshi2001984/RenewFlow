const fs = require("fs");
const path = require("path");

const LOGO_PATH = path.join(__dirname, "..", "assets", "renewflow-logo.png");

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getLogoAssets() {
  const hasLogo = fs.existsSync(LOGO_PATH);
  const attachments = hasLogo
    ? [
        {
          filename: "renewflow-logo.png",
          path: LOGO_PATH,
          cid: "renewflow-logo",
        },
      ]
    : [];

  const logoMarkup = hasLogo
    ? `<img src="cid:renewflow-logo" alt="RenewFlow" width="40" height="40" style="display:block;border-radius:10px;border:0;" />`
    : `<div style="width:40px;height:40px;line-height:40px;text-align:center;border-radius:10px;background:#6366f1;color:#ffffff;font-weight:700;font-size:15px;">RF</div>`;

  return { attachments, logoMarkup };
}

function wrapEmailLayout({ subject, heading, bodyHtml, footerNote = "Automated security notification" }) {
  const { attachments, logoMarkup } = getLogoAssets();

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 20px rgba(15,23,42,0.06);">
            <tr>
              <td style="background-color:#0f172a;padding:24px 28px;">
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="vertical-align:middle;padding-right:12px;">
                      ${logoMarkup}
                    </td>
                    <td style="vertical-align:middle;">
                      <div style="font-size:18px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">RenewFlow</div>
                      <div style="font-size:12px;color:#94a3b8;margin-top:2px;">Contract &amp; Renewal Management</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr>
              <td style="padding:32px 28px 24px 28px;">
                <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:700;color:#0f172a;">
                  ${escapeHtml(heading)}
                </h1>
                ${bodyHtml}
              </td>
            </tr>

            <tr>
              <td style="border-top:1px solid #e2e8f0;background-color:#f8fafc;padding:16px 28px;text-align:center;font-size:12px;color:#94a3b8;">
                &copy; ${new Date().getFullYear()} RenewFlow &bull; ${escapeHtml(footerNote)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { html, attachments };
}

function buildOtpCardHtml({ otp, expiryMinutes, label = "One-Time Password (OTP)" }) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px 0;">
    <tr>
      <td align="center" style="background-color:#eef2ff;border:1px dashed #6366f1;border-radius:12px;padding:22px 16px;">
        <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:1.5px;color:#4f46e5;margin-bottom:8px;">
          ${escapeHtml(label)}
        </div>
        <div style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:800;letter-spacing:10px;color:#1e1b4b;line-height:1.2;">
          ${escapeHtml(otp)}
        </div>
      </td>
    </tr>
  </table>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px 0;">
    <tr>
      <td style="background-color:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 14px;font-size:13px;line-height:1.5;color:#92400e;">
        <strong>Valid for ${expiryMinutes} minutes only.</strong> This OTP expires automatically after ${expiryMinutes} minutes or once used.
      </td>
    </tr>
  </table>`;
}

function buildPasswordResetOtpEmail({ name, otp, expiryMinutes = 10 }) {
  const safeName = escapeHtml(name || "there");
  const subject = "RenewFlow — Your Password Reset OTP";

  const text = [
    `Hi ${name || "there"},`,
    "",
    `Your RenewFlow password reset OTP is: ${otp}`,
    "",
    `This code is valid for ${expiryMinutes} minutes only and can be used once.`,
    "If you did not request a password reset, you can safely ignore this email.",
    "",
    "— RenewFlow Team",
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#475569;">
      Hi ${safeName}, use the one-time verification code below to reset your RenewFlow account password.
    </p>
    ${buildOtpCardHtml({ otp, expiryMinutes, label: "Password Reset OTP" })}
    <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
      If you did not request a password reset, no action is required—your password will remain unchanged. Never share this code with anyone.
    </p>
  `;

  const { html, attachments } = wrapEmailLayout({
    subject,
    heading: "Reset your password",
    bodyHtml,
  });

  return { subject, text, html, attachments };
}

function buildVerifyRegistrationOtpEmail({ name, company, otp, expiryMinutes = 10 }) {
  const safeName = escapeHtml(name || "there");
  const safeCompany = escapeHtml(company || "your workspace");
  const subject = "RenewFlow — Verify Your Email to Activate Workspace";

  const text = [
    `Hi ${name || "there"},`,
    "",
    `Thanks for registering ${company || "your workspace"} on RenewFlow.`,
    `Your email verification OTP is: ${otp}`,
    "",
    `This code is valid for ${expiryMinutes} minutes only.`,
    "If you did not sign up for RenewFlow, you can safely ignore this email.",
    "",
    "— RenewFlow Team",
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#475569;">
      Hi ${safeName}, enter the verification code below to verify your email and activate <strong>${safeCompany}</strong> on RenewFlow.
    </p>
    ${buildOtpCardHtml({ otp, expiryMinutes, label: "Email Verification OTP" })}
    <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
      If you did not create this account, simply ignore this email. Never share this OTP with anyone.
    </p>
  `;

  const { html, attachments } = wrapEmailLayout({
    subject,
    heading: "Verify your email address",
    bodyHtml,
  });

  return { subject, text, html, attachments };
}

function buildWelcomeSecurityEmail({ name, company, email }) {
  const safeName = escapeHtml(name || "there");
  const safeCompany = escapeHtml(company || "your workspace");
  const safeEmail = escapeHtml(email || "");
  const subject = `Welcome to RenewFlow — ${company || "Workspace"} Activated`;

  const text = [
    `Hi ${name || "there"},`,
    "",
    `Your RenewFlow account (${email}) is verified and your workspace "${company}" is now active with Admin access.`,
    "",
    "If you did not authorize creating this workspace, reset your password immediately.",
    "",
    "— RenewFlow Team",
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#475569;">
      Hi ${safeName}, your email <strong>${safeEmail}</strong> has been verified and your workspace <strong>${safeCompany}</strong> is now active.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px 0;">
      <tr>
        <td style="background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:14px 16px;font-size:13px;line-height:1.6;color:#166534;">
          <strong>Workspace:</strong> ${safeCompany}<br/>
          <strong>Your Role:</strong> Admin<br/>
          <strong>Status:</strong> Active &amp; Verified
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
      If you did not create this account, please reset your password immediately.
    </p>
  `;

  const { html, attachments } = wrapEmailLayout({
    subject,
    heading: "Your workspace is ready",
    bodyHtml,
    footerNote: "Workspace creation confirmation",
  });

  return { subject, text, html, attachments };
}

function buildPlatformNewWorkspaceAlertEmail({ name, email, company, createdAt }) {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeCompany = escapeHtml(company);
  const timestamp = createdAt ? new Date(createdAt).toISOString() : new Date().toISOString();
  const subject = `[RenewFlow Alert] New Workspace Registered: ${company}`;

  const text = [
    "A new workspace has been verified and activated on RenewFlow:",
    "",
    `Workspace: ${company}`,
    `Owner: ${name}`,
    `Email: ${email}`,
    `Role: Admin`,
    `Timestamp (UTC): ${timestamp}`,
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#475569;">
      A new company workspace has completed email verification and become active on RenewFlow:
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 16px 0;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
      <tr>
        <td style="padding:14px 16px;font-size:13px;line-height:1.8;color:#334155;">
          <strong>Workspace:</strong> ${safeCompany}<br/>
          <strong>Admin Name:</strong> ${safeName}<br/>
          <strong>Admin Email:</strong> ${safeEmail}<br/>
          <strong>Verified At (UTC):</strong> ${escapeHtml(timestamp)}
        </td>
      </tr>
    </table>
  `;

  const { html, attachments } = wrapEmailLayout({
    subject,
    heading: "New workspace registered",
    bodyHtml,
    footerNote: "Platform owner security alert",
  });

  return { subject, text, html, attachments };
}

function buildRenewalReminderEmail({
  recipientName,
  contractTitle,
  vendorName,
  reminderLabel,
  renewalDateStr,
  cancellationDeadlineStr,
}) {
  const safeName = escapeHtml(recipientName || "there");
  const safeTitle = escapeHtml(contractTitle);
  const safeVendor = escapeHtml(vendorName || "Vendor");
  const safeLabel = escapeHtml(reminderLabel);
  const subject = `[RenewFlow Reminder] ${contractTitle} — ${reminderLabel}`;

  const text = [
    `Hi ${recipientName || "there"},`,
    "",
    `Reminder for contract "${contractTitle}" (${vendorName || "Vendor"}): ${reminderLabel}.`,
    `Renewal Date: ${renewalDateStr}`,
    `Cancellation Notice Deadline: ${cancellationDeadlineStr}`,
    "",
    "Review this contract in RenewFlow's Renewal Center to submit a renewal or cancellation decision.",
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#475569;">
      Hi ${safeName}, this is an automated renewal notice for <strong>${safeTitle}</strong> (${safeVendor}).
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px 0;background-color:#fffbeb;border:1px solid #fde68a;border-radius:12px;">
      <tr>
        <td style="padding:16px;font-size:13px;line-height:1.7;color:#92400e;">
          <strong>Alert:</strong> ${safeLabel}<br/>
          <strong>Renewal Date:</strong> ${escapeHtml(renewalDateStr)}<br/>
          <strong>Cancellation Deadline:</strong> ${escapeHtml(cancellationDeadlineStr)}
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
      Open RenewFlow &rarr; Renewal Center to review contract terms and submit a renewal or cancellation request.
    </p>
  `;

  const { html, attachments } = wrapEmailLayout({
    subject,
    heading: "Upcoming contract renewal notice",
    bodyHtml,
    footerNote: "Automated renewal reminder",
  });

  return { subject, text, html, attachments };
}

function buildTeamInvitationEmail({
  inviterName,
  companyName,
  role,
  acceptUrl,
  expiryDays = 7,
}) {
  const safeInviter = escapeHtml(inviterName || "A teammate");
  const safeCompany = escapeHtml(companyName || "RenewFlow Workspace");
  const safeRole = escapeHtml(role || "Employee");
  const safeUrl = escapeHtml(acceptUrl);
  const subject = `You're invited to join ${companyName || "RenewFlow"} on RenewFlow`;

  const text = [
    `Hi,`,
    "",
    `${inviterName || "A teammate"} invited you to join "${companyName}" on RenewFlow as ${role}.`,
    "",
    `Accept your invitation here (valid for ${expiryDays} days):`,
    acceptUrl,
    "",
    "If you were not expecting this invitation, you can safely ignore this email.",
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#475569;">
      <strong>${safeInviter}</strong> invited you to join <strong>${safeCompany}</strong> on RenewFlow with the <strong>${safeRole}</strong> role.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px 0;">
      <tr>
        <td align="center" style="padding:8px 0;">
          <a href="${safeUrl}" style="display:inline-block;background-color:#4f46e5;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:10px;">
            Accept Workspace Invitation
          </a>
        </td>
      </tr>
    </table>
    <p style="margin:0 0 8px 0;font-size:12px;line-height:1.6;color:#64748b;">
      This single-use link expires in ${expiryDays} days. Or copy this URL:
    </p>
    <p style="margin:0;font-size:12px;word-break:break-all;color:#4f46e5;">${safeUrl}</p>
  `;

  const { html, attachments } = wrapEmailLayout({
    subject,
    heading: `Join ${companyName || "RenewFlow"}`,
    bodyHtml,
    footerNote: "Workspace team invitation",
  });

  return { subject, text, html, attachments };
}

function buildEmployeePasswordResetAdminAlertEmail({
  adminName,
  employeeName,
  employeeEmail,
  role,
  organizationName,
  eventType = "requested",
  timestamp,
}) {
  const isCompleted = eventType === "completed";
  const safeAdmin = escapeHtml(adminName || "Admin");
  const safeEmployee = escapeHtml(employeeName || "Team Member");
  const safeEmail = escapeHtml(employeeEmail || "");
  const safeRole = escapeHtml(role || "Employee");
  const safeOrg = escapeHtml(organizationName || "RenewFlow Workspace");
  const ts = timestamp ? new Date(timestamp).toISOString() : new Date().toISOString();
  const actionLabel = isCompleted ? "completed a password reset" : "requested a password reset OTP";

  const subject = `[RenewFlow Security Alert] ${employeeName || employeeEmail} ${
    isCompleted ? "reset password" : "requested password reset"
  } — ${organizationName || "Workspace"}`;

  const text = [
    `Hi ${adminName || "Admin"},`,
    "",
    `${employeeName || "A team member"} (${employeeEmail}, role: ${role}) ${actionLabel} in "${organizationName}".`,
    `Timestamp (UTC): ${ts}`,
    "",
    "They are using RenewFlow's self-service email OTP recovery. If you did not expect this activity, open RenewFlow -> Team to review or suspend this member.",
  ].join("\n");

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#475569;">
      Hi ${safeAdmin}, a non-admin member of <strong>${safeOrg}</strong> ${actionLabel}:
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px 0;background-color:#fff1f2;border:1px solid #fecdd3;border-radius:12px;">
      <tr>
        <td style="padding:16px;font-size:13px;line-height:1.75;color:#9f1239;">
          <strong>Member:</strong> ${safeEmployee}<br/>
          <strong>Email:</strong> ${safeEmail}<br/>
          <strong>Role:</strong> ${safeRole}<br/>
          <strong>Event:</strong> ${isCompleted ? "Password Reset Completed" : "Forgot Password OTP Requested"}<br/>
          <strong>Time (UTC):</strong> ${escapeHtml(ts)}
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
      No action is needed if this was expected. If this activity looks suspicious, sign in as Admin and open <strong>Team</strong> to suspend the member immediately.
    </p>
  `;

  const { html, attachments } = wrapEmailLayout({
    subject,
    heading: "Member password reset alert",
    bodyHtml,
    footerNote: "Workspace security alert",
  });

  return { subject, text, html, attachments };
}

module.exports = {
  buildPasswordResetOtpEmail,
  buildVerifyRegistrationOtpEmail,
  buildWelcomeSecurityEmail,
  buildPlatformNewWorkspaceAlertEmail,
  buildRenewalReminderEmail,
  buildTeamInvitationEmail,
  buildEmployeePasswordResetAdminAlertEmail,
};
