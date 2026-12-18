export function formatMoney(minorUnits = 0, currency = "USD") {
  const safeMinor = Number.isFinite(Number(minorUnits)) ? Number(minorUnits) : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeMinor / 100);
  } catch {
    return `${currency || "USD"} ${(safeMinor / 100).toFixed(2)}`;
  }
}

export function formatDate(value, timeZone = "UTC") {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: timeZone || "UTC",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function formatDateTime(value, timeZone = "UTC") {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: timeZone || "UTC",
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export function toDateInputValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function daysUntil(value) {
  if (!value) return null;
  const ms = new Date(value).getTime() - Date.now();
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

export function riskBadgeClasses(riskLevel) {
  switch (riskLevel) {
    case "high":
      return "border border-rose-500/40 bg-rose-500/15 text-rose-300";
    case "medium":
      return "border border-amber-500/40 bg-amber-500/15 text-amber-300";
    case "low":
    default:
      return "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
  }
}

export function statusBadgeClasses(status) {
  switch (status) {
    case "active":
      return "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
    case "draft":
      return "border border-sky-500/30 bg-sky-500/10 text-sky-300";
    case "pending_renewal":
      return "border border-amber-500/30 bg-amber-500/10 text-amber-300";
    case "cancelled":
      return "border border-rose-500/30 bg-rose-500/10 text-rose-300";
    case "archived":
    default:
      return "border border-slate-700 bg-slate-800 text-slate-400";
  }
}

const AUDIT_ACTION_LABELS = {
  "contract.created": "Created contract",
  "contract.updated": "Updated contract",
  "contract.archived": "Archived contract",
  "contract.deleted_draft": "Deleted draft contract",
  "contract.renewed": "Completed contract renewal",
  "contract.cancelled": "Completed contract cancellation",
  "document.uploaded": "Uploaded PDF document",
  "document.deleted": "Removed PDF document",
  "comment.added": "Added internal comment",
  "renewal_request.submitted": "Submitted renewal request",
  "renewal_request.approved": "Approved renewal request",
  "renewal_request.rejected": "Rejected renewal request",
  "renewal_request.changes_requested": "Requested changes on renewal",
  "security.password_reset_requested": "Requested password reset OTP",
  "security.password_reset_completed": "Completed password reset",
  "invitation.sent": "Sent team invitation",
  "invitation.accepted": "Accepted team invitation",
  "invitation.revoked": "Revoked team invitation",
  "membership.updated": "Updated team member",
};

export function formatAuditAction(action = "") {
  if (AUDIT_ACTION_LABELS[action]) {
    return AUDIT_ACTION_LABELS[action];
  }
  const readable = String(action).replace(/[._]/g, " ").trim();
  return readable ? readable.charAt(0).toUpperCase() + readable.slice(1) : "Activity recorded";
}

function titleCaseFallback(value = "") {
  const words = String(value)
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
}

const STATUS_LABELS = {
  active: "Active",
  draft: "Draft",
  pending_renewal: "Pending Renewal",
  cancelled: "Cancelled",
  archived: "Archived",
  suspended: "Suspended",
  pending: "Pending Approval",
  approved: "Approved",
  rejected: "Rejected",
  changes_requested: "Changes Requested",
  completed: "Completed",
  resubmitted: "Resubmitted",
  accepted: "Accepted",
  revoked: "Revoked",
  expired: "Expired",
  sent: "Sent",
  failed: "Failed",
  skipped: "Skipped",
};

export function formatStatusLabel(status = "") {
  if (!status) return "Unknown";
  return STATUS_LABELS[status] || titleCaseFallback(status);
}

const DECISION_LABELS = {
  renew: "Renew",
  cancel: "Cancel",
  resubmit: "Resubmit",
};

export function formatDecisionLabel(decision = "") {
  if (!decision) return "Review";
  return DECISION_LABELS[decision] || titleCaseFallback(decision);
}

export function formatDecisionSummary(decision = "", status = "") {
  const action = decision === "cancel" ? "cancellation" : "renewal";
  switch (status) {
    case "draft":
      return decision === "cancel" ? "Draft cancellation" : "Draft renewal";
    case "pending":
      return decision === "cancel"
        ? "Cancellation pending approval"
        : "Renewal pending approval";
    case "approved":
      return decision === "cancel"
        ? "Approved for cancellation"
        : "Approved for renewal";
    case "changes_requested":
      return `Changes requested on ${action}`;
    case "rejected":
      return decision === "cancel" ? "Cancellation rejected" : "Renewal rejected";
    case "completed":
      return decision === "cancel" ? "Cancellation completed" : "Renewal completed";
    default:
      return `${formatDecisionLabel(decision)} (${formatStatusLabel(status)})`;
  }
}

const RISK_LABELS = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export function formatRiskLabel(riskLevel = "", { withSuffix = false } = {}) {
  const label = RISK_LABELS[riskLevel] || titleCaseFallback(riskLevel || "low");
  return withSuffix ? `${label} Risk` : label;
}

const BILLING_FREQUENCY_LABELS = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  one_time: "One-time",
};

export function formatBillingFrequency(frequency = "") {
  if (!frequency) return "—";
  return BILLING_FREQUENCY_LABELS[frequency] || titleCaseFallback(frequency);
}

const REMINDER_TYPE_LABELS = {
  renewal_90d: "90-day renewal reminder",
  renewal_60d: "60-day renewal reminder",
  renewal_30d: "30-day renewal reminder",
  renewal_custom: "Custom renewal reminder",
  cancellation_urgent: "Urgent cancellation notice",
};

export function formatReminderType(type = "") {
  if (!type) return "Reminder";
  return REMINDER_TYPE_LABELS[type] || titleCaseFallback(type);
}

const ENTITY_TYPE_LABELS = {
  contract: "Contract",
  document: "Document",
  comment: "Comment",
  vendor: "Vendor",
  department: "Department",
  organization: "Workspace",
  membership: "Team Member",
  invitation: "Invitation",
  renewal_request: "Renewal Request",
};

export function formatEntityType(entityType = "") {
  if (!entityType) return "Record";
  return ENTITY_TYPE_LABELS[entityType] || titleCaseFallback(entityType);
}

const CATEGORY_LABELS = {
  renewals: "Renewals",
  approvals: "Approvals",
  contracts: "Contracts",
  security: "Security",
};

export function formatNotificationCategory(category = "") {
  if (!category) return "General";
  return CATEGORY_LABELS[category] || titleCaseFallback(category);
}
