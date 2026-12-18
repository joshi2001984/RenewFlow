const Contract = require("../models/Contract");
const ContractVersion = require("../models/ContractVersion");
const Document = require("../models/Document");
const Membership = require("../models/Membership");
const RenewalRequest = require("../models/RenewalRequest");
const AppError = require("../utils/AppError");
const { escapeRegex } = require("../utils/queryUtils");
const {
  MS_PER_DAY,
  addMonthsUTC,
  buildContractSnapshot,
  calculateAnnualizedAmount,
  calculateCancellationDeadline,
  calculateRisk,
} = require("../utils/contractLogic");
const { recordAuditLog } = require("./auditService");
const { createNotification } = require("./notificationService");
const { sendWorkspaceWebhooks } = require("./webhookService");
const { triggerOrgReminderCycle } = require("./reminderService");

function formatRequest(doc) {
  const contract = doc.contractId && doc.contractId.title ? doc.contractId : null;
  const vendor = contract?.vendorId && contract.vendorId.name ? contract.vendorId : null;
  const requester = doc.requestedBy && doc.requestedBy.name ? doc.requestedBy : null;
  const approver = doc.approverId && doc.approverId.name ? doc.approverId : null;
  const completer = doc.completedBy && doc.completedBy.name ? doc.completedBy : null;

  const costDifference =
    doc.decision === "renew" && typeof doc.proposedAmount === "number"
      ? doc.proposedAmount - doc.originalAmount
      : null;

  return {
    id: doc._id,
    organizationId: doc.organizationId,
    contractId: contract ? contract._id : doc.contractId,
    contract: contract
      ? {
          id: contract._id,
          title: contract.title,
          status: contract.status,
          amount: contract.amount,
          currency: contract.currency,
          billingFrequency: contract.billingFrequency,
          renewalDate: contract.renewalDate,
          cancellationDeadline: contract.cancellationDeadline,
          vendorName: vendor?.name || "Vendor",
        }
      : null,
    requestedBy: requester
      ? { id: requester._id, name: requester.name, email: requester.email }
      : doc.requestedBy,
    decision: doc.decision,
    originalAmount: doc.originalAmount,
    originalCurrency: doc.originalCurrency,
    originalBillingFrequency: doc.originalBillingFrequency,
    originalRenewalDate: doc.originalRenewalDate,
    proposedAmount: doc.proposedAmount,
    proposedTermMonths: doc.proposedTermMonths,
    proposedBillingFrequency: doc.proposedBillingFrequency,
    costDifference,
    intendedCancellationDate: doc.intendedCancellationDate,
    noticeConfirmed: Boolean(doc.noticeConfirmed),
    reason: doc.reason,
    notes: doc.notes || "",
    status: doc.status,
    approver: approver
      ? { id: approver._id, name: approver.name, email: approver.email }
      : null,
    approvedAt: doc.approvedAt,
    rejectedAt: doc.rejectedAt,
    decisionComment: doc.decisionComment || "",
    comments: (doc.comments || []).map((cm) => ({
      id: cm._id,
      body: cm.body,
      createdAt: cm.createdAt,
      user:
        cm.userId && cm.userId.name
          ? { id: cm.userId._id, name: cm.userId.name, email: cm.userId.email }
          : null,
    })),
    completedBy: completer
      ? { id: completer._id, name: completer.name, email: completer.email }
      : null,
    completedAt: doc.completedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function populateRequest(query) {
  return query
    .populate({
      path: "contractId",
      select: "title status amount currency billingFrequency renewalDate cancellationDeadline vendorId",
      populate: { path: "vendorId", select: "name" },
    })
    .populate("requestedBy", "name email")
    .populate("approverId", "name email")
    .populate("completedBy", "name email")
    .populate("comments.userId", "name email");
}

async function notifyApprovers({ organizationId, request, contractTitle, requesterId }) {
  const approvers = await Membership.find({
    organizationId,
    role: { $in: ["Admin", "Finance"] },
    status: "active",
  }).select("userId");

  const others = approvers.filter((m) => String(m.userId) !== String(requesterId));
  const targets = others.length > 0 ? others : approvers;

  await Promise.all([
    ...targets.map((m) =>
      createNotification({
        organizationId,
        userId: m.userId,
        type: "approval_requested",
        category: "approvals",
        title: `Renewal approval requested: ${contractTitle}`,
        message: `A ${request.decision} request was submitted and is waiting for review.`,
        relatedType: "renewal_request",
        relatedId: request._id,
        deepLink: `/approvals?requestId=${request._id}`,
      })
    ),
    sendWorkspaceWebhooks({
      organizationId,
      title: `Approval Requested: ${contractTitle}`,
      message: `A ${request.decision} request was submitted and is waiting for Finance/Admin review.`,
      severity: "info",
      deepLink: `/approvals?requestId=${request._id}`,
    }),
  ]);
}

async function listRenewals({ organizationId, query }) {
  const now = new Date();
  const filter = {
    organizationId,
    status: { $in: ["active", "pending_renewal"] },
    renewalDate: { $ne: null },
  };

  if (query.riskLevel && query.riskLevel !== "all") {
    filter.riskLevel = query.riskLevel;
  }

  const contracts = await Contract.find(filter)
    .populate("vendorId", "name category")
    .populate("ownerId", "name email")
    .sort({ renewalDate: 1 });

  const contractIds = contracts.map((c) => c._id);
  const requests = await RenewalRequest.find({
    organizationId,
    contractId: { $in: contractIds },
  })
    .sort({ createdAt: -1 })
    .select("contractId status decision updatedAt");

  const latestByContract = new Map();
  for (const r of requests) {
    const key = String(r.contractId);
    if (!latestByContract.has(key)) {
      latestByContract.set(key, {
        id: r._id,
        status: r.status,
        decision: r.decision,
        updatedAt: r.updatedAt,
      });
    }
  }

  let items = contracts.map((c) => {
    const daysRemaining = c.renewalDate
      ? Math.ceil((new Date(c.renewalDate).getTime() - now.getTime()) / MS_PER_DAY)
      : null;
    const daysToCancel = c.cancellationDeadline
      ? Math.ceil((new Date(c.cancellationDeadline).getTime() - now.getTime()) / MS_PER_DAY)
      : null;
    const latestRequest = latestByContract.get(String(c._id)) || null;

    return {
      id: c._id,
      title: c.title,
      vendorId: c.vendorId?._id || c.vendorId,
      vendorName: c.vendorId?.name || "Vendor",
      ownerName: c.ownerId?.name || "Unassigned",
      amount: c.amount,
      annualizedAmount: c.annualizedAmount,
      currency: c.currency,
      billingFrequency: c.billingFrequency,
      renewalDate: c.renewalDate,
      cancellationDeadline: c.cancellationDeadline,
      daysRemaining,
      daysToCancel,
      autoRenew: Boolean(c.autoRenew),
      status: c.status,
      riskScore: c.riskScore,
      riskLevel: c.riskLevel,
      riskReasons: c.riskReasons || [],
      latestRequest,
      decisionStatus: latestRequest?.status || "none",
    };
  });

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), "i");
    items = items.filter((i) => regex.test(i.title) || regex.test(i.vendorName));
  }

  if (query.windowDays && query.windowDays !== "all") {
    if (query.windowDays === "overdue") {
      items = items.filter((i) => i.daysRemaining !== null && i.daysRemaining < 0);
    } else {
      const maxDays = Number(query.windowDays);
      items = items.filter(
        (i) => i.daysRemaining !== null && i.daysRemaining >= 0 && i.daysRemaining <= maxDays
      );
    }
  }

  if (query.decisionStatus && query.decisionStatus !== "all") {
    items = items.filter((i) => i.decisionStatus === query.decisionStatus);
  }

  const groupedByRisk = {
    high: items.filter((i) => i.riskLevel === "high"),
    medium: items.filter((i) => i.riskLevel === "medium"),
    low: items.filter((i) => i.riskLevel === "low"),
  };

  return {
    items,
    counts: {
      total: items.length,
      high: groupedByRisk.high.length,
      medium: groupedByRisk.medium.length,
      low: groupedByRisk.low.length,
    },
  };
}

async function createOrSubmitRenewalRequest({
  organizationId,
  contractId,
  userId,
  payload,
}) {
  const contract = await Contract.findOne({ _id: contractId, organizationId });
  if (!contract) {
    throw new AppError("Contract not found", 404);
  }
  if (["archived", "cancelled"].includes(contract.status)) {
    throw new AppError("Cannot start a renewal review for an archived or cancelled contract", 400);
  }

  const targetStatus = payload.action === "save_draft" ? "draft" : "pending";
  let reqDoc = null;

  if (payload.requestId) {
    reqDoc = await RenewalRequest.findOne({
      _id: payload.requestId,
      organizationId,
      contractId,
    });
    if (!reqDoc) {
      throw new AppError("Renewal request draft not found", 404);
    }
    if (!["draft", "changes_requested"].includes(reqDoc.status)) {
      throw new AppError("Only draft or changes-requested reviews can be edited", 400);
    }
  } else {
    reqDoc = new RenewalRequest({
      organizationId,
      contractId,
      requestedBy: userId,
      originalAmount: contract.amount,
      originalCurrency: contract.currency,
      originalBillingFrequency: contract.billingFrequency,
      originalRenewalDate: contract.renewalDate,
    });
  }

  reqDoc.decision = payload.decision;
  reqDoc.proposedAmount =
    payload.decision === "renew" ? payload.proposedAmount ?? contract.amount : null;
  reqDoc.proposedTermMonths =
    payload.decision === "renew" ? payload.proposedTermMonths ?? 12 : null;
  reqDoc.proposedBillingFrequency =
    payload.decision === "renew"
      ? payload.proposedBillingFrequency || contract.billingFrequency
      : null;
  reqDoc.intendedCancellationDate =
    payload.decision === "cancel" ? payload.intendedCancellationDate || null : null;
  reqDoc.noticeConfirmed =
    payload.decision === "cancel" ? Boolean(payload.noticeConfirmed) : false;
  reqDoc.reason = payload.reason?.trim() || "Draft renewal review";
  reqDoc.notes = payload.notes || "";
  reqDoc.status = targetStatus;

  await reqDoc.save();

  if (targetStatus === "pending") {
    if (contract.status === "active") {
      contract.status = "pending_renewal";
      contract.updatedBy = userId;
      await contract.save();
    }

    await Promise.all([
      recordAuditLog({
        organizationId,
        actorId: userId,
        action: "renewal_request.submitted",
        entityType: "contract",
        entityId: contract._id,
        after: {
          requestId: reqDoc._id,
          decision: reqDoc.decision,
          proposedAmount: reqDoc.proposedAmount,
          proposedTermMonths: reqDoc.proposedTermMonths,
        },
      }),
      notifyApprovers({
        organizationId,
        request: reqDoc,
        contractTitle: contract.title,
        requesterId: userId,
      }),
    ]);
  }

  const populated = await populateRequest(RenewalRequest.findById(reqDoc._id));
  return formatRequest(populated);
}

async function listApprovalRequests({ organizationId, query }) {
  const filter = { organizationId };
  if (query.status && query.status !== "all") {
    filter.status = query.status;
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total, countsRaw] = await Promise.all([
    populateRequest(
      RenewalRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit)
    ),
    RenewalRequest.countDocuments(filter),
    RenewalRequest.aggregate([
      { $match: { organizationId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const counts = {
    all: 0,
    draft: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    changes_requested: 0,
    completed: 0,
  };
  for (const row of countsRaw) {
    if (row._id && Object.prototype.hasOwnProperty.call(counts, row._id)) {
      counts[row._id] = row.count;
    }
    counts.all += row.count;
  }

  return {
    items: items.map(formatRequest),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
    counts,
  };
}

async function getRenewalRequestById({ organizationId, requestId }) {
  const doc = await populateRequest(
    RenewalRequest.findOne({ _id: requestId, organizationId })
  );
  if (!doc) {
    throw new AppError("Renewal request not found", 404);
  }
  return formatRequest(doc);
}

async function approveRequest({ organizationId, requestId, actorId, comment = "" }) {
  const doc = await RenewalRequest.findOne({ _id: requestId, organizationId });
  if (!doc) {
    throw new AppError("Renewal request not found", 404);
  }
  if (doc.status !== "pending") {
    throw new AppError("Only pending renewal requests can be approved", 400);
  }

  doc.status = "approved";
  doc.approverId = actorId;
  doc.approvedAt = new Date();
  doc.decisionComment = comment || "Approved";
  if (comment) {
    doc.comments.push({ userId: actorId, body: `Approved: ${comment}` });
  }
  await doc.save();

  const contract = await Contract.findById(doc.contractId).select("title");

  await Promise.all([
    recordAuditLog({
      organizationId,
      actorId,
      action: "renewal_request.approved",
      entityType: "contract",
      entityId: doc.contractId,
      after: { requestId: doc._id, decision: doc.decision },
    }),
    createNotification({
      organizationId,
      userId: doc.requestedBy,
      type: "approval_decided",
      category: "approvals",
      title: `Request approved: ${contract?.title || "Contract"}`,
      message: `Your ${doc.decision} request was approved and is ready to be completed.`,
      relatedType: "renewal_request",
      relatedId: doc._id,
      deepLink: `/approvals?requestId=${doc._id}`,
    }),
    sendWorkspaceWebhooks({
      organizationId,
      title: `Renewal Request Approved: ${contract?.title || "Contract"}`,
      message: `A ${doc.decision} request was approved.`,
      severity: "success",
      deepLink: `/approvals?requestId=${doc._id}`,
    }),
  ]);

  if (doc.decision === "renew") {
    triggerOrgReminderCycle(organizationId);
  }

  const populated = await populateRequest(RenewalRequest.findById(doc._id));
  return formatRequest(populated);
}

async function rejectRequest({ organizationId, requestId, actorId, reason }) {
  const doc = await RenewalRequest.findOne({ _id: requestId, organizationId });
  if (!doc) {
    throw new AppError("Renewal request not found", 404);
  }
  if (doc.status !== "pending") {
    throw new AppError("Only pending renewal requests can be rejected", 400);
  }

  doc.status = "rejected";
  doc.approverId = actorId;
  doc.rejectedAt = new Date();
  doc.decisionComment = reason.trim();
  doc.comments.push({ userId: actorId, body: `Rejected: ${reason.trim()}` });
  await doc.save();

  const contract = await Contract.findOne({ _id: doc.contractId, organizationId });
  if (contract && contract.status === "pending_renewal") {
    contract.status = "active";
    contract.updatedBy = actorId;
    await contract.save();
  }

  await Promise.all([
    recordAuditLog({
      organizationId,
      actorId,
      action: "renewal_request.rejected",
      entityType: "contract",
      entityId: doc.contractId,
      after: { requestId: doc._id, reason: doc.decisionComment },
    }),
    createNotification({
      organizationId,
      userId: doc.requestedBy,
      type: "approval_decided",
      category: "approvals",
      title: `Request rejected: ${contract?.title || "Contract"}`,
      message: `Reason: ${doc.decisionComment}`,
      relatedType: "renewal_request",
      relatedId: doc._id,
      deepLink: `/approvals?requestId=${doc._id}`,
    }),
    sendWorkspaceWebhooks({
      organizationId,
      title: `Renewal Request Rejected: ${contract?.title || "Contract"}`,
      message: `Reason: ${doc.decisionComment}`,
      severity: "warning",
      deepLink: `/approvals?requestId=${doc._id}`,
    }),
  ]);

  if (doc.decision === "renew") {
    triggerOrgReminderCycle(organizationId);
  }

  const populated = await populateRequest(RenewalRequest.findById(doc._id));
  return formatRequest(populated);
}

async function requestChanges({ organizationId, requestId, actorId, comment }) {
  const doc = await RenewalRequest.findOne({ _id: requestId, organizationId });
  if (!doc) {
    throw new AppError("Renewal request not found", 404);
  }
  if (doc.status !== "pending") {
    throw new AppError("Only pending requests can be returned for changes", 400);
  }

  doc.status = "changes_requested";
  doc.decisionComment = comment.trim();
  doc.comments.push({ userId: actorId, body: `Changes requested: ${comment.trim()}` });
  await doc.save();

  const contract = await Contract.findById(doc.contractId).select("title");

  await Promise.all([
    recordAuditLog({
      organizationId,
      actorId,
      action: "renewal_request.changes_requested",
      entityType: "contract",
      entityId: doc.contractId,
      after: { requestId: doc._id, comment: doc.decisionComment },
    }),
    createNotification({
      organizationId,
      userId: doc.requestedBy,
      type: "approval_decided",
      category: "approvals",
      title: `Changes requested: ${contract?.title || "Contract"}`,
      message: doc.decisionComment,
      relatedType: "renewal_request",
      relatedId: doc._id,
      deepLink: `/renewals/${doc.contractId}/review?requestId=${doc._id}`,
    }),
  ]);

  if (doc.decision === "renew") {
    triggerOrgReminderCycle(organizationId);
  }

  const populated = await populateRequest(RenewalRequest.findById(doc._id));
  return formatRequest(populated);
}

async function resubmitRequest({ organizationId, requestId, actorId, role, payload }) {
  const doc = await RenewalRequest.findOne({ _id: requestId, organizationId });
  if (!doc) {
    throw new AppError("Renewal request not found", 404);
  }
  if (!["changes_requested", "draft"].includes(doc.status)) {
    throw new AppError("Only draft or changes-requested reviews can be resubmitted", 400);
  }

  const isManager = role === "Admin" || role === "Finance";
  if (!isManager && String(doc.requestedBy) !== String(actorId)) {
    throw new AppError("You do not have permission to resubmit this request", 403);
  }

  return createOrSubmitRenewalRequest({
    organizationId,
    contractId: doc.contractId,
    userId: actorId,
    payload: {
      ...payload,
      requestId: doc._id,
      action: "submit",
    },
  });
}

async function completeRequest({ organizationId, requestId, actorId }) {
  const doc = await RenewalRequest.findOne({ _id: requestId, organizationId });
  if (!doc) {
    throw new AppError("Renewal request not found", 404);
  }
  if (doc.status !== "approved") {
    throw new AppError(
      "Only approved renewal requests can be completed and applied to the contract",
      400
    );
  }

  const contract = await Contract.findOne({ _id: doc.contractId, organizationId });
  if (!contract) {
    throw new AppError("Associated contract not found", 404);
  }

  const before = buildContractSnapshot(contract);
  const previousAmount = contract.amount;
  const docCount = await Document.countDocuments({ organizationId, contractId: contract._id });

  if (doc.decision === "renew") {
    const newFreq = doc.proposedBillingFrequency || contract.billingFrequency;
    const newAmount =
      typeof doc.proposedAmount === "number" ? doc.proposedAmount : contract.amount;
    const termMonths = doc.proposedTermMonths || 12;
    const baseDate = contract.renewalDate || new Date();
    const newRenewalDate = addMonthsUTC(baseDate, termMonths);

    contract.amount = newAmount;
    contract.billingFrequency = newFreq;
    contract.annualizedAmount = calculateAnnualizedAmount(newAmount, newFreq);
    contract.renewalDate = newRenewalDate;
    if (contract.endDate) {
      contract.endDate = addMonthsUTC(contract.endDate, termMonths);
    }
    contract.cancellationDeadline = calculateCancellationDeadline(
      newRenewalDate,
      contract.noticeDays
    );
    contract.status = "active";

    const risk = calculateRisk({
      status: contract.status,
      renewalDate: contract.renewalDate,
      cancellationDeadline: contract.cancellationDeadline,
      ownerId: contract.ownerId,
      hasDocument: docCount > 0,
      autoRenew: contract.autoRenew,
      previousAmount,
      amount: newAmount,
    });
    contract.riskScore = risk.riskScore;
    contract.riskLevel = risk.riskLevel;
    contract.riskReasons = risk.riskReasons;
  } else {
    contract.status = "cancelled";
    contract.autoRenew = false;
    contract.endDate = doc.intendedCancellationDate || contract.renewalDate || new Date();
    contract.riskScore = 0;
    contract.riskLevel = "low";
    contract.riskReasons = [];
  }

  contract.version = (contract.version || 1) + 1;
  contract.updatedBy = actorId;
  await contract.save();

  doc.status = "completed";
  doc.completedBy = actorId;
  doc.completedAt = new Date();
  await doc.save();

  const after = buildContractSnapshot(contract);

  await Promise.all([
    ContractVersion.create({
      organizationId,
      contractId: contract._id,
      version: contract.version,
      snapshot: after,
      changedBy: actorId,
      reason: `Renewal workflow (${doc.decision}): ${doc.reason}`,
    }),
    recordAuditLog({
      organizationId,
      actorId,
      action:
        doc.decision === "renew"
          ? "contract.renewed"
          : "contract.cancelled",
      entityType: "contract",
      entityId: contract._id,
      before,
      after,
    }),
    createNotification({
      organizationId,
      userId: doc.requestedBy,
      type: "contract_updated",
      category: "contracts",
      title:
        doc.decision === "renew"
          ? `Contract renewed: ${contract.title}`
          : `Contract cancelled: ${contract.title}`,
      message:
        doc.decision === "renew"
          ? "Approved renewal terms have been applied to the contract."
          : "Approved cancellation has been applied to the contract.",
      relatedType: "contract",
      relatedId: contract._id,
      deepLink: `/contracts/${contract._id}`,
    }),
  ]);

  if (doc.decision === "renew") {
    triggerOrgReminderCycle(organizationId);
  }

  const populated = await populateRequest(RenewalRequest.findById(doc._id));
  return formatRequest(populated);
}

module.exports = {
  listRenewals,
  createOrSubmitRenewalRequest,
  listApprovalRequests,
  getRenewalRequestById,
  approveRequest,
  rejectRequest,
  requestChanges,
  resubmitRequest,
  completeRequest,
};
