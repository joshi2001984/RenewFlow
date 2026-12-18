const Contract = require("../models/Contract");
const Membership = require("../models/Membership");
const Organization = require("../models/Organization");
const ReminderJob = require("../models/ReminderJob");
const { sendEmail } = require("../config/email");
const { MS_PER_DAY } = require("../utils/contractLogic");
const { buildRenewalReminderEmail } = require("../utils/emailTemplates");
const { createNotification } = require("./notificationService");
const { sendWorkspaceWebhooks } = require("./webhookService");

function formatReminderJob(job) {
  return {
    id: job._id,
    contractId: job.contractId?._id || job.contractId,
    contractTitle: job.contractId?.title || undefined,
    recipientUserId: job.recipientUserId?._id || job.recipientUserId,
    recipientEmail: job.recipientUserId?.email || undefined,
    reminderType: job.reminderType,
    targetDate: job.targetDate,
    scheduledFor: job.scheduledFor,
    status: job.status,
    attempts: job.attempts,
    lastError: job.lastError || "",
    sentAt: job.sentAt,
    dedupeKey: job.dedupeKey,
  };
}

function resolveMilestoneType(daysBefore) {
  if (daysBefore === 90) return "renewal_90d";
  if (daysBefore === 60) return "renewal_60d";
  if (daysBefore === 30) return "renewal_30d";
  return "renewal_custom";
}

function formatDateInZone(date, timeZone = "UTC") {
  if (!date) return "N/A";
  try {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone,
    }).format(new Date(date));
  } catch {
    return new Date(date).toISOString().slice(0, 10);
  }
}

async function scheduleDueReminders({ organizationId = null, now = new Date() } = {}) {
  const contractFilter = {
    status: { $in: ["active", "pending_renewal"] },
    renewalDate: { $ne: null },
  };
  if (organizationId) {
    contractFilter.organizationId = organizationId;
  }

  const contracts = await Contract.find(contractFilter).select(
    "organizationId title ownerId renewalDate cancellationDeadline"
  );
  if (contracts.length === 0) return { scheduledCount: 0 };

  const orgIds = Array.from(new Set(contracts.map((c) => String(c.organizationId))));
  const [orgs, adminMemberships] = await Promise.all([
    Organization.find({ _id: { $in: orgIds } }).select("settings timezone"),
    Membership.find({
      organizationId: { $in: orgIds },
      role: "Admin",
      status: "active",
    })
      .sort({ createdAt: 1 })
      .select("organizationId userId"),
  ]);

  const orgMap = new Map(orgs.map((o) => [String(o._id), o]));
  const fallbackAdminByOrg = new Map();
  for (const m of adminMemberships) {
    const key = String(m.organizationId);
    if (!fallbackAdminByOrg.has(key)) {
      fallbackAdminByOrg.set(key, m.userId);
    }
  }

  let scheduledCount = 0;

  for (const contract of contracts) {
    const orgKey = String(contract.organizationId);
    const org = orgMap.get(orgKey);
    const recipientUserId = contract.ownerId || fallbackAdminByOrg.get(orgKey);
    if (!recipientUserId) continue;

    const reminderDays = org?.settings?.reminderDays?.length
      ? org.settings.reminderDays
      : [90, 60, 30];
    const urgentNoticeDays = org?.settings?.urgentNoticeDays ?? 7;

    const candidates = [];

    const renewalTime = new Date(contract.renewalDate).getTime();
    if (renewalTime >= now.getTime() - 7 * MS_PER_DAY) {
      const renewalIsoDay = new Date(renewalTime).toISOString().slice(0, 10);
      for (const daysBefore of reminderDays) {
        const scheduledFor = new Date(renewalTime - daysBefore * MS_PER_DAY);
        if (scheduledFor <= now) {
          const reminderType = resolveMilestoneType(daysBefore);
          candidates.push({
            reminderType,
            targetDate: new Date(renewalTime),
            scheduledFor,
            dedupeKey: `${contract._id}:${reminderType}:${renewalIsoDay}:${daysBefore}`,
          });
        }
      }
    }

    if (contract.cancellationDeadline) {
      const cancelTime = new Date(contract.cancellationDeadline).getTime();
      if (cancelTime >= now.getTime() - 3 * MS_PER_DAY) {
        const cancelIsoDay = new Date(cancelTime).toISOString().slice(0, 10);
        const urgentScheduledFor = new Date(cancelTime - urgentNoticeDays * MS_PER_DAY);
        if (urgentScheduledFor <= now) {
          candidates.push({
            reminderType: "cancellation_urgent",
            targetDate: new Date(cancelTime),
            scheduledFor: urgentScheduledFor,
            dedupeKey: `${contract._id}:cancellation_urgent:${cancelIsoDay}`,
          });
        }
      }
    }

    for (const item of candidates) {
      try {
        await ReminderJob.create({
          organizationId: contract.organizationId,
          contractId: contract._id,
          recipientUserId,
          reminderType: item.reminderType,
          targetDate: item.targetDate,
          scheduledFor: item.scheduledFor,
          status: "pending",
          dedupeKey: item.dedupeKey,
        });
        scheduledCount += 1;
      } catch (err) {
        if (err.code !== 11000) throw err;
      }
    }
  }

  return { scheduledCount };
}

async function processDueReminders({ organizationId = null, now = new Date() } = {}) {
  const jobFilter = {
    $or: [
      { status: "pending" },
      { status: "failed", attempts: { $lt: 3 } },
    ],
    scheduledFor: { $lte: now },
  };
  if (organizationId) {
    jobFilter.organizationId = organizationId;
  }

  const jobs = await ReminderJob.find(jobFilter)
    .populate({
      path: "contractId",
      select: "title renewalDate cancellationDeadline status vendorId",
      populate: { path: "vendorId", select: "name" },
    })
    .populate("recipientUserId", "name email status")
    .populate("organizationId", "timezone")
    .sort({ scheduledFor: 1 })
    .limit(100);

  let sentCount = 0;
  let failedCount = 0;

  for (const job of jobs) {
    const contract = job.contractId;
    const recipient = job.recipientUserId;

    if (
      !contract ||
      !recipient ||
      recipient.status !== "active" ||
      !["active", "pending_renewal"].includes(contract.status)
    ) {
      job.status = "skipped";
      await job.save();
      continue;
    }

    const tz = job.organizationId?.timezone || "UTC";
    const renewalDateStr = formatDateInZone(contract.renewalDate, tz);
    const cancellationDeadlineStr = formatDateInZone(contract.cancellationDeadline, tz);

    const isUrgent = job.reminderType === "cancellation_urgent";
    const labelMap = {
      renewal_90d: "90 days before renewal",
      renewal_60d: "60 days before renewal",
      renewal_30d: "30 days before renewal",
      renewal_custom: "Upcoming contract renewal",
      cancellation_urgent: "Urgent cancellation notice deadline approaching",
    };
    const reminderLabel = labelMap[job.reminderType] || "Upcoming contract renewal";

    try {
      await createNotification({
        organizationId: job.organizationId?._id || job.organizationId,
        userId: recipient._id,
        type: isUrgent ? "cancellation_urgent" : "renewal_reminder",
        category: "renewals",
        title: `${isUrgent ? "Urgent: " : ""}${contract.title}`,
        message: `${reminderLabel}. Renewal: ${renewalDateStr} | Notice deadline: ${cancellationDeadlineStr}.`,
        relatedType: "contract",
        relatedId: contract._id,
        deepLink: `/renewals/${contract._id}/review`,
        dedupeKey: `notif:${job.dedupeKey}`,
      });

      sendWorkspaceWebhooks({
        organizationId: job.organizationId?._id || job.organizationId,
        title: `${isUrgent ? "Urgent Notice: " : "Renewal Reminder: "}${contract.title}`,
        message: `${reminderLabel}. Renewal: ${renewalDateStr} | Notice deadline: ${cancellationDeadlineStr}.`,
        severity: isUrgent ? "urgent" : "warning",
        deepLink: `/renewals/${contract._id}/review`,
      }).catch(() => {});

      const emailPayload = buildRenewalReminderEmail({
        recipientName: recipient.name,
        contractTitle: contract.title,
        vendorName: contract.vendorId?.name,
        reminderLabel,
        renewalDateStr,
        cancellationDeadlineStr,
      });

      await sendEmail({
        to: recipient.email,
        ...emailPayload,
      });

      job.status = "sent";
      job.attempts += 1;
      job.sentAt = new Date();
      job.lastError = "";
      await job.save();
      sentCount += 1;
    } catch (err) {
      job.status = "failed";
      job.attempts += 1;
      job.lastError = err.message || "Delivery failed";
      await job.save();
      failedCount += 1;
    }
  }

  return { processedCount: jobs.length, sentCount, failedCount };
}

let activeCycleQueue = Promise.resolve();

function runReminderCycle({ organizationId = null } = {}) {
  const task = activeCycleQueue.then(async () => {
    const now = new Date();
    const scheduled = await scheduleDueReminders({ organizationId, now });
    const processed = await processDueReminders({ organizationId, now });
    return {
      scheduledCount: scheduled.scheduledCount,
      ...processed,
    };
  });

  // Prevent a failed run from blocking subsequent cycles
  activeCycleQueue = task.catch(() => {});
  return task;
}

function triggerOrgReminderCycle(organizationId) {
  if (!organizationId || process.env.DISABLE_REMINDER_WORKER === "true") {
    return;
  }
  setImmediate(() => {
    runReminderCycle({ organizationId })
      .then((result) => {
        if (result.scheduledCount > 0 || result.sentCount > 0 || result.failedCount > 0) {
          console.log(
            `[AutoReminder] org=${organizationId} scheduled=${result.scheduledCount} sent=${result.sentCount} failed=${result.failedCount}`
          );
        }
      })
      .catch((err) => {
        console.error("[AutoReminder Error]", err.message);
      });
  });
}

async function listReminderJobs({
  organizationId,
  status = "all",
  page = 1,
  limit = 10,
}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
  const skip = (safePage - 1) * safeLimit;

  const baseFilter = { organizationId };
  const queryFilter =
    status && status !== "all" ? { ...baseFilter, status } : baseFilter;

  const [jobs, total, sentCount, pendingCount, failedCount] = await Promise.all([
    ReminderJob.find(queryFilter)
      .populate("contractId", "title")
      .populate("recipientUserId", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit),
    ReminderJob.countDocuments(queryFilter),
    ReminderJob.countDocuments({ ...baseFilter, status: "sent" }),
    ReminderJob.countDocuments({ ...baseFilter, status: "pending" }),
    ReminderJob.countDocuments({ ...baseFilter, status: "failed" }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / safeLimit));

  return {
    items: jobs.map(formatReminderJob),
    summary: {
      sentCount,
      pendingCount,
      failedCount,
    },
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
    },
  };
}

module.exports = {
  scheduleDueReminders,
  processDueReminders,
  runReminderCycle,
  triggerOrgReminderCycle,
  listReminderJobs,
};
