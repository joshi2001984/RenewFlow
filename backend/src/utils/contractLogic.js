const MS_PER_DAY = 24 * 60 * 60 * 1000;

function calculateAnnualizedAmount(amountMinor, billingFrequency) {
  const safeAmount = Number.isFinite(amountMinor) ? Math.max(0, Math.round(amountMinor)) : 0;
  switch (billingFrequency) {
    case "monthly":
      return safeAmount * 12;
    case "quarterly":
      return safeAmount * 4;
    case "yearly":
      return safeAmount;
    case "one_time":
    default:
      return 0;
  }
}

/**
 * Adds calendar months in UTC without overflowing month-end dates (e.g. Jan 31 + 1m -> Feb 28/29).
 */
function addMonthsUTC(dateInput, months) {
  const src = new Date(dateInput);
  const year = src.getUTCFullYear();
  const month = src.getUTCMonth() + Math.round(months);
  const day = src.getUTCDate();
  const targetMonthStart = new Date(Date.UTC(year, month, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetMonthStart.getUTCFullYear(), targetMonthStart.getUTCMonth() + 1, 0)
  ).getUTCDate();
  return new Date(
    Date.UTC(
      targetMonthStart.getUTCFullYear(),
      targetMonthStart.getUTCMonth(),
      Math.min(day, lastDayOfTargetMonth),
      src.getUTCHours(),
      src.getUTCMinutes(),
      src.getUTCSeconds()
    )
  );
}

/**
 * Calendar-day subtraction in UTC: cancellationDeadline = renewalDate - noticeDays.
 */
function calculateCancellationDeadline(renewalDate, noticeDays = 0) {
  if (!renewalDate) return null;
  const renewalMs = new Date(renewalDate).getTime();
  if (!Number.isFinite(renewalMs)) return null;
  const days = Math.max(0, Math.round(Number(noticeDays) || 0));
  return new Date(renewalMs - days * MS_PER_DAY);
}

function calculateRisk({
  status,
  renewalDate,
  cancellationDeadline,
  ownerId,
  hasDocument = false,
  autoRenew = true,
  previousAmount = null,
  amount = 0,
  now = new Date(),
}) {
  if (status === "archived" || status === "cancelled") {
    return { riskScore: 0, riskLevel: "low", riskReasons: [] };
  }

  let score = 0;
  const reasons = [];
  const nowMs = now.getTime();

  if (cancellationDeadline) {
    const daysToDeadline = Math.ceil((new Date(cancellationDeadline).getTime() - nowMs) / MS_PER_DAY);
    if (daysToDeadline <= 0 && autoRenew) {
      score += 40;
      reasons.push("Cancellation notice deadline has passed");
    } else if (daysToDeadline > 0 && daysToDeadline <= 14) {
      score += 35;
      reasons.push("Cancellation deadline is within 14 days");
    } else if (daysToDeadline > 14 && daysToDeadline <= 30) {
      score += 20;
      reasons.push("Cancellation deadline is within 30 days");
    }
  }

  if (renewalDate) {
    const daysToRenewal = Math.ceil((new Date(renewalDate).getTime() - nowMs) / MS_PER_DAY);
    if (daysToRenewal >= 0 && daysToRenewal <= 30) {
      score += 20;
      reasons.push("Renewal date is within 30 days");
    }
  }

  if (!ownerId) {
    score += 15;
    reasons.push("No contract owner assigned");
  }

  if (!hasDocument) {
    score += 15;
    reasons.push("No contract PDF uploaded");
  }

  if (
    typeof previousAmount === "number" &&
    previousAmount > 0 &&
    amount > Math.round(previousAmount * 1.2)
  ) {
    score += 15;
    reasons.push("Contract amount increased by more than 20%");
  }

  const riskScore = Math.min(100, Math.max(0, score));
  const riskLevel = riskScore >= 60 ? "high" : riskScore >= 30 ? "medium" : "low";

  return { riskScore, riskLevel, riskReasons: reasons };
}

function buildContractSnapshot(contract) {
  return {
    title: contract.title,
    vendorId: contract.vendorId?._id || contract.vendorId,
    departmentId: contract.departmentId?._id || contract.departmentId || null,
    ownerId: contract.ownerId?._id || contract.ownerId || null,
    category: contract.category,
    description: contract.description || "",
    amount: contract.amount,
    currency: contract.currency,
    billingFrequency: contract.billingFrequency,
    paymentTerms: contract.paymentTerms,
    annualizedAmount: contract.annualizedAmount,
    startDate: contract.startDate,
    endDate: contract.endDate,
    renewalDate: contract.renewalDate,
    noticeDays: contract.noticeDays,
    cancellationDeadline: contract.cancellationDeadline,
    autoRenew: Boolean(contract.autoRenew),
    reminderDays: contract.reminderDays || [90, 60, 30],
    status: contract.status,
  };
}

module.exports = {
  MS_PER_DAY,
  addMonthsUTC,
  calculateAnnualizedAmount,
  calculateCancellationDeadline,
  calculateRisk,
  buildContractSnapshot,
};
