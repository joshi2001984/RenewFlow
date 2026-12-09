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
