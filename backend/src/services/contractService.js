const mongoose = require("mongoose");
const Contract = require("../models/Contract");
const ContractVersion = require("../models/ContractVersion");
const Document = require("../models/Document");
const Comment = require("../models/Comment");
const AuditLog = require("../models/AuditLog");
const Vendor = require("../models/Vendor");
const Department = require("../models/Department");
const Membership = require("../models/Membership");
const Organization = require("../models/Organization");
const AppError = require("../utils/AppError");
const { escapeRegex, escapeCsvCell } = require("../utils/queryUtils");
const {
  MS_PER_DAY,
  calculateAnnualizedAmount,
  calculateCancellationDeadline,
  calculateRisk,
  buildContractSnapshot,
} = require("../utils/contractLogic");
const { recordAuditLog } = require("./auditService");
const { triggerOrgReminderCycle } = require("./reminderService");

const SORT_FIELDS = new Set([
  "title",
  "amount",
  "annualizedAmount",
  "renewalDate",
  "cancellationDeadline",
  "riskScore",
  "status",
  "createdAt",
]);

const IMPORTANT_FIELDS = [
  "title",
  "vendorId",
  "amount",
  "currency",
  "billingFrequency",
  "startDate",
  "endDate",
  "renewalDate",
  "noticeDays",
  "autoRenew",
  "status",
];

function formatContract(doc) {
  const vendor = doc.vendorId && doc.vendorId.name ? doc.vendorId : null;
  const dept = doc.departmentId && doc.departmentId.name ? doc.departmentId : null;
  const owner = doc.ownerId && doc.ownerId.name ? doc.ownerId : null;

  return {
    id: doc._id,
    organizationId: doc.organizationId,
    title: doc.title,
    category: doc.category,
    description: doc.description || "",
    vendorId: vendor ? vendor._id : doc.vendorId,
    vendor: vendor ? { id: vendor._id, name: vendor.name, category: vendor.category } : null,
    departmentId: dept ? dept._id : doc.departmentId || null,
    department: dept ? { id: dept._id, name: dept.name } : null,
    ownerId: owner ? owner._id : doc.ownerId || null,
    owner: owner ? { id: owner._id, name: owner.name, email: owner.email } : null,
    amount: doc.amount,
    currency: doc.currency,
    billingFrequency: doc.billingFrequency,
    paymentTerms: doc.paymentTerms || "Net 30",
    annualizedAmount: doc.annualizedAmount,
    startDate: doc.startDate,
    endDate: doc.endDate,
    renewalDate: doc.renewalDate,
    noticeDays: doc.noticeDays,
    cancellationDeadline: doc.cancellationDeadline,
    autoRenew: Boolean(doc.autoRenew),
    reminderDays: doc.reminderDays || [90, 60, 30],
    status: doc.status,
    riskScore: doc.riskScore,
    riskLevel: doc.riskLevel,
    riskReasons: doc.riskReasons || [],
    version: doc.version || 1,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function populateContract(query) {
  return query
    .populate("vendorId", "name category status")
    .populate("departmentId", "name status")
    .populate("ownerId", "name email");
}

async function verifyOrgReferences({ organizationId, vendorId, departmentId, ownerId }) {
  if (vendorId) {
    const vendor = await Vendor.findOne({ _id: vendorId, organizationId });
    if (!vendor) {
      throw new AppError("Selected vendor does not belong to this workspace", 400, [
        { field: "vendorId", message: "Invalid vendor for this workspace" },
      ]);
    }
  }

  if (departmentId) {
    const dept = await Department.findOne({ _id: departmentId, organizationId });
    if (!dept) {
      throw new AppError("Selected department does not belong to this workspace", 400, [
        { field: "departmentId", message: "Invalid department for this workspace" },
      ]);
    }
  }

  if (ownerId) {
    const membership = await Membership.findOne({
      userId: ownerId,
      organizationId,
      status: "active",
    });
    if (!membership) {
      throw new AppError("Selected owner is not an active member of this workspace", 400, [
        { field: "ownerId", message: "Invalid contract owner for this workspace" },
      ]);
    }
  }
}

async function buildContractFilter({ organizationId, query }) {
  const filter = { organizationId };
  const {
    search,
    status,
    category,
    vendorId,
    departmentId,
    ownerId,
    riskLevel,
    renewalWindowDays,
  } = query;

  if (status && status !== "all") {
    filter.status = status;
  }

  if (category && category !== "all") {
    filter.category = category;
  }

  if (vendorId && mongoose.Types.ObjectId.isValid(vendorId)) {
    filter.vendorId = vendorId;
  }

  if (departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
    filter.departmentId = departmentId;
  }

  if (ownerId && mongoose.Types.ObjectId.isValid(ownerId)) {
    filter.ownerId = ownerId;
  }

  if (riskLevel && riskLevel !== "all") {
    filter.riskLevel = riskLevel;
  }

  if (renewalWindowDays) {
    const now = new Date();
    const until = new Date(now.getTime() + Number(renewalWindowDays) * MS_PER_DAY);
    filter.renewalDate = { $gte: now, $lte: until };
    if (!status || status === "all") {
      filter.status = { $in: ["active", "pending_renewal"] };
    }
  }

  if (search) {
    const regex = { $regex: escapeRegex(search), $options: "i" };
    const matchingVendors = await Vendor.find({
      organizationId,
      name: regex,
    }).select("_id");
    const vendorIds = matchingVendors.map((v) => v._id);
    filter.$or = [
      { title: regex },
      { category: regex },
      ...(vendorIds.length > 0 ? [{ vendorId: { $in: vendorIds } }] : []),
    ];
  }

  return filter;
}

function buildContractSort(sortBy = "createdAt", sortOrder = "desc") {
  const field = SORT_FIELDS.has(sortBy) ? sortBy : "createdAt";
  const dir = sortOrder === "asc" ? 1 : -1;
  return { [field]: dir, _id: dir };
}

async function getContractMeta(organizationId) {
  const [vendors, departments, memberships] = await Promise.all([
    Vendor.find({ organizationId, status: "active" })
      .sort({ name: 1 })
      .select("name category"),
    Department.find({ organizationId, status: "active" })
      .sort({ name: 1 })
      .select("name"),
    Membership.find({ organizationId, status: "active" })
      .populate("userId", "name email")
      .sort({ createdAt: 1 }),
  ]);

  return {
    vendors: vendors.map((v) => ({ id: v._id, name: v.name, category: v.category })),
    departments: departments.map((d) => ({ id: d._id, name: d.name })),
    members: memberships
      .filter((m) => m.userId)
      .map((m) => ({
        id: m.userId._id,
        name: m.userId.name,
        email: m.userId.email,
        role: m.role,
      })),
  };
}

async function listContracts({ organizationId, query }) {
  const filter = await buildContractFilter({ organizationId, query });
  const sort = buildContractSort(query.sortBy, query.sortOrder);
  const skip = (query.page - 1) * query.limit;

  const [items, total, categories, statusCountsRaw] = await Promise.all([
    populateContract(Contract.find(filter).sort(sort).skip(skip).limit(query.limit)),
    Contract.countDocuments(filter),
    Contract.distinct("category", { organizationId }),
    Contract.aggregate([
      { $match: { organizationId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const counts = {
    all: 0,
    draft: 0,
    active: 0,
    pending_renewal: 0,
    cancelled: 0,
    archived: 0,
  };
  for (const row of statusCountsRaw) {
    if (row._id && Object.prototype.hasOwnProperty.call(counts, row._id)) {
      counts[row._id] = row.count;
    }
    counts.all += row.count;
  }

  return {
    items: items.map(formatContract),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
    categories: categories.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    counts,
  };
}

async function exportContractsCsv({ organizationId, query }) {
  const filter = await buildContractFilter({ organizationId, query });
  const sort = buildContractSort(query.sortBy, query.sortOrder);
  const items = await populateContract(Contract.find(filter).sort(sort).limit(2000));

  const headers = [
    "Title",
    "Vendor",
    "Department",
    "Owner",
    "Category",
    "Status",
    "Currency",
    "Amount (Minor Units)",
    "Annualized Amount (Minor Units)",
    "Billing Frequency",
    "Start Date",
    "End Date",
    "Renewal Date",
    "Notice Days",
    "Cancellation Deadline",
    "Auto Renew",
    "Risk Level",
    "Risk Score",
  ];

  const rows = items.map((c) =>
    [
      c.title,
      c.vendorId?.name || "",
      c.departmentId?.name || "",
      c.ownerId?.name || "",
      c.category,
      c.status,
      c.currency,
      c.amount,
      c.annualizedAmount,
      c.billingFrequency,
      c.startDate ? new Date(c.startDate).toISOString().slice(0, 10) : "",
      c.endDate ? new Date(c.endDate).toISOString().slice(0, 10) : "",
      c.renewalDate ? new Date(c.renewalDate).toISOString().slice(0, 10) : "",
      c.noticeDays,
      c.cancellationDeadline ? new Date(c.cancellationDeadline).toISOString().slice(0, 10) : "",
      c.autoRenew ? "Yes" : "No",
      c.riskLevel,
      c.riskScore,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}

async function createContract({ organizationId, userId, payload, skipReminderTrigger = false }) {
  await verifyOrgReferences({
    organizationId,
    vendorId: payload.vendorId,
    departmentId: payload.departmentId,
    ownerId: payload.ownerId,
  });

  const org = await Organization.findById(organizationId).select("currency");
  const currency = payload.currency || org?.currency || "USD";
  const annualizedAmount = calculateAnnualizedAmount(payload.amount, payload.billingFrequency);
  const cancellationDeadline = calculateCancellationDeadline(
    payload.renewalDate,
    payload.noticeDays
  );
  const risk = calculateRisk({
    status: payload.status || "active",
    renewalDate: payload.renewalDate,
    cancellationDeadline,
    ownerId: payload.ownerId,
    hasDocument: false,
    autoRenew: payload.autoRenew,
    amount: payload.amount,
  });

  const contract = await Contract.create({
    organizationId,
    vendorId: payload.vendorId,
    departmentId: payload.departmentId || null,
    ownerId: payload.ownerId || null,
    title: payload.title.trim(),
    category: payload.category.trim(),
    description: payload.description || "",
    amount: payload.amount,
    currency,
    billingFrequency: payload.billingFrequency,
    paymentTerms: payload.paymentTerms || "Net 30",
    annualizedAmount,
    startDate: payload.startDate,
    endDate: payload.endDate || null,
    renewalDate: payload.renewalDate || null,
    noticeDays: payload.noticeDays ?? 30,
    cancellationDeadline,
    autoRenew: payload.autoRenew ?? true,
    reminderDays: payload.reminderDays || [90, 60, 30],
    status: payload.status || "active",
    riskScore: risk.riskScore,
    riskLevel: risk.riskLevel,
    riskReasons: risk.riskReasons,
    version: 1,
    createdBy: userId,
    updatedBy: userId,
  });

  await Promise.all([
    ContractVersion.create({
      organizationId,
      contractId: contract._id,
      version: 1,
      snapshot: buildContractSnapshot(contract),
      changedBy: userId,
      reason: "Initial contract creation",
    }),
    recordAuditLog({
      organizationId,
      actorId: userId,
      action: "contract.created",
      entityType: "contract",
      entityId: contract._id,
      after: buildContractSnapshot(contract),
    }),
  ]);

  if (
    !skipReminderTrigger &&
    ["active", "pending_renewal"].includes(contract.status) &&
    contract.renewalDate
  ) {
    triggerOrgReminderCycle(organizationId);
  }

  const populated = await populateContract(Contract.findById(contract._id));
  return formatContract(populated);
}

async function getContractById({ organizationId, contractId }) {
  const contract = await populateContract(
    Contract.findOne({ _id: contractId, organizationId })
  );
  if (!contract) {
    throw new AppError("Contract not found", 404);
  }

  const [documents, commentsCount, versionsCount] = await Promise.all([
    Document.find({ organizationId, contractId })
      .populate("uploadedBy", "name email")
      .sort({ createdAt: -1 }),
    Comment.countDocuments({ organizationId, contractId }),
    ContractVersion.countDocuments({ organizationId, contractId }),
  ]);

  return {
    contract: formatContract(contract),
    documents: documents.map((d) => ({
      id: d._id,
      originalName: d.originalName,
      mimeType: d.mimeType,
      size: d.size,
      uploadedBy: d.uploadedBy
        ? { id: d.uploadedBy._id, name: d.uploadedBy.name, email: d.uploadedBy.email }
        : null,
      createdAt: d.createdAt,
    })),
    commentsCount,
    versionsCount,
  };
}

function hasFieldChanged(existing, nextVal, key) {
  if (nextVal === undefined) return false;
  const oldVal = existing[key];
  if (oldVal instanceof Date || nextVal instanceof Date) {
    const oldMs = oldVal ? new Date(oldVal).getTime() : null;
    const newMs = nextVal ? new Date(nextVal).getTime() : null;
    return oldMs !== newMs;
  }
  return String(oldVal ?? "") !== String(nextVal ?? "");
}

async function updateContract({ organizationId, userId, contractId, payload }) {
  const contract = await Contract.findOne({ _id: contractId, organizationId });
  if (!contract) {
    throw new AppError("Contract not found", 404);
  }

  await verifyOrgReferences({
    organizationId,
    vendorId: payload.vendorId,
    departmentId: payload.departmentId,
    ownerId: payload.ownerId,
  });

  const importantChanged = IMPORTANT_FIELDS.some((key) =>
    hasFieldChanged(contract, payload[key], key)
  );
  if (importantChanged && !payload.reason?.trim()) {
    throw new AppError(
      "A change reason is required when editing contract terms, amount, dates, or status",
      400,
      [{ field: "reason", message: "Change reason is required" }]
    );
  }

  const nextStart = payload.startDate ?? contract.startDate;
  const nextEnd = payload.endDate !== undefined ? payload.endDate : contract.endDate;
  if (nextEnd && nextStart && new Date(nextEnd) < new Date(nextStart)) {
    throw new AppError("End date cannot be earlier than start date", 400, [
      { field: "endDate", message: "End date cannot be earlier than start date" },
    ]);
  }

  const nextStatus = payload.status ?? contract.status;
  const nextFreq = payload.billingFrequency ?? contract.billingFrequency;
  const nextRenewal =
    payload.renewalDate !== undefined ? payload.renewalDate : contract.renewalDate;
  if (nextStatus !== "draft" && nextFreq !== "one_time" && !nextRenewal) {
    throw new AppError("Renewal date is required for recurring active contracts", 400, [
      { field: "renewalDate", message: "Renewal date is required" },
    ]);
  }

  const beforeSnapshot = buildContractSnapshot(contract);
  const previousAmount = contract.amount;

  const updatable = [
    "title",
    "vendorId",
    "departmentId",
    "ownerId",
    "category",
    "description",
    "amount",
    "currency",
    "billingFrequency",
    "paymentTerms",
    "startDate",
    "endDate",
    "renewalDate",
    "noticeDays",
    "autoRenew",
    "reminderDays",
    "status",
  ];
  for (const field of updatable) {
    if (payload[field] !== undefined) {
      contract[field] = payload[field];
    }
  }

  const docCount = await Document.countDocuments({ organizationId, contractId: contract._id });
  contract.annualizedAmount = calculateAnnualizedAmount(
    contract.amount,
    contract.billingFrequency
  );
  contract.cancellationDeadline = calculateCancellationDeadline(
    contract.renewalDate,
    contract.noticeDays
  );
  const risk = calculateRisk({
    status: contract.status,
    renewalDate: contract.renewalDate,
    cancellationDeadline: contract.cancellationDeadline,
    ownerId: contract.ownerId,
    hasDocument: docCount > 0,
    autoRenew: contract.autoRenew,
    previousAmount,
    amount: contract.amount,
  });
  contract.riskScore = risk.riskScore;
  contract.riskLevel = risk.riskLevel;
  contract.riskReasons = risk.riskReasons;
  contract.updatedBy = userId;

  if (importantChanged) {
    contract.version = (contract.version || 1) + 1;
  }

  await contract.save();

  const afterSnapshot = buildContractSnapshot(contract);
  const postOps = [
    recordAuditLog({
      organizationId,
      actorId: userId,
      action: "contract.updated",
      entityType: "contract",
      entityId: contract._id,
      before: beforeSnapshot,
      after: afterSnapshot,
    }),
  ];

  if (importantChanged) {
    postOps.push(
      ContractVersion.create({
        organizationId,
        contractId: contract._id,
        version: contract.version,
        snapshot: afterSnapshot,
        changedBy: userId,
        reason: payload.reason.trim(),
      })
    );
  }

  await Promise.all(postOps);

  if (["active", "pending_renewal"].includes(contract.status) && contract.renewalDate) {
    triggerOrgReminderCycle(organizationId);
  }

  const populated = await populateContract(Contract.findById(contract._id));
  return formatContract(populated);
}

async function duplicateContract({ organizationId, userId, contractId }) {
  const source = await Contract.findOne({ _id: contractId, organizationId });
  if (!source) {
    throw new AppError("Contract not found", 404);
  }

  return createContract({
    organizationId,
    userId,
    payload: {
      title: `Copy of ${source.title}`.slice(0, 160),
      vendorId: source.vendorId,
      departmentId: source.departmentId,
      ownerId: source.ownerId,
      category: source.category,
      description: source.description,
      amount: source.amount,
      currency: source.currency,
      billingFrequency: source.billingFrequency,
      paymentTerms: source.paymentTerms,
      startDate: source.startDate,
      endDate: source.endDate,
      renewalDate: source.renewalDate,
      noticeDays: source.noticeDays,
      autoRenew: source.autoRenew,
      reminderDays: source.reminderDays,
      status: "draft",
    },
  });
}

async function archiveContract({ organizationId, userId, contractId }) {
  const contract = await Contract.findOne({ _id: contractId, organizationId });
  if (!contract) {
    throw new AppError("Contract not found", 404);
  }

  const before = buildContractSnapshot(contract);
  contract.status = "archived";
  contract.riskScore = 0;
  contract.riskLevel = "low";
  contract.riskReasons = [];
  contract.updatedBy = userId;
  await contract.save();

  await recordAuditLog({
    organizationId,
    actorId: userId,
    action: "contract.archived",
    entityType: "contract",
    entityId: contract._id,
    before,
    after: buildContractSnapshot(contract),
  });

  const populated = await populateContract(Contract.findById(contract._id));
  return formatContract(populated);
}

async function deleteDraftContract({ organizationId, userId, contractId }) {
  const contract = await Contract.findOne({ _id: contractId, organizationId });
  if (!contract) {
    throw new AppError("Contract not found", 404);
  }
  if (contract.status !== "draft") {
    throw new AppError("Only draft contracts can be deleted. Archive active contracts instead.", 400);
  }

  await Promise.all([
    ContractVersion.deleteMany({ organizationId, contractId }),
    Comment.deleteMany({ organizationId, contractId }),
    Contract.deleteOne({ _id: contractId, organizationId }),
    recordAuditLog({
      organizationId,
      actorId: userId,
      action: "contract.deleted_draft",
      entityType: "contract",
      entityId: contract._id,
      before: buildContractSnapshot(contract),
    }),
  ]);
}

async function bulkActionContracts({ organizationId, userId, payload }) {
  const { ids, action, ownerId, departmentId } = payload;

  if (action === "assign_owner") {
    if (ownerId) {
      await verifyOrgReferences({ organizationId, ownerId });
    }
    const result = await Contract.updateMany(
      { _id: { $in: ids }, organizationId },
      { $set: { ownerId: ownerId || null, updatedBy: userId } }
    );
    await Promise.all(
      ids.map((id) => recalculateContractRisk(id, organizationId))
    );
    return { matchedCount: result.matchedCount, modifiedCount: result.modifiedCount };
  }

  if (action === "change_department") {
    if (departmentId) {
      await verifyOrgReferences({ organizationId, departmentId });
    }
    const result = await Contract.updateMany(
      { _id: { $in: ids }, organizationId },
      { $set: { departmentId: departmentId || null, updatedBy: userId } }
    );
    return { matchedCount: result.matchedCount, modifiedCount: result.modifiedCount };
  }

  if (action === "archive") {
    const result = await Contract.updateMany(
      { _id: { $in: ids }, organizationId },
      {
        $set: {
          status: "archived",
          riskScore: 0,
          riskLevel: "low",
          riskReasons: [],
          updatedBy: userId,
        },
      }
    );
    return { matchedCount: result.matchedCount, modifiedCount: result.modifiedCount };
  }

  throw new AppError("Unsupported bulk action", 400);
}

async function getContractHistory({ organizationId, contractId }) {
  const contract = await Contract.findOne({ _id: contractId, organizationId }).select("_id");
  if (!contract) {
    throw new AppError("Contract not found", 404);
  }

  const [versions, auditLogs] = await Promise.all([
    ContractVersion.find({ organizationId, contractId })
      .populate("changedBy", "name email")
      .sort({ version: -1 }),
    AuditLog.find({ organizationId, entityType: "contract", entityId: contractId })
      .populate("actorId", "name email")
      .sort({ createdAt: -1 })
      .limit(50),
  ]);

  return {
    versions: versions.map((v) => ({
      id: v._id,
      version: v.version,
      reason: v.reason,
      snapshot: v.snapshot,
      changedBy: v.changedBy
        ? { id: v.changedBy._id, name: v.changedBy.name, email: v.changedBy.email }
        : null,
      createdAt: v.createdAt,
    })),
    auditLogs: auditLogs.map((a) => ({
      id: a._id,
      action: a.action,
      before: a.before,
      after: a.after,
      actor: a.actorId
        ? { id: a.actorId._id, name: a.actorId.name, email: a.actorId.email }
        : null,
      createdAt: a.createdAt,
    })),
  };
}

async function importContractsCsv({ organizationId, userId, payload }) {
  const [vendors, org] = await Promise.all([
    Vendor.find({ organizationId, status: "active" }),
    Organization.findById(organizationId).select("currency"),
  ]);

  const vendorByName = new Map(vendors.map((v) => [v.normalizedName, v]));
  const defaultCurrency = org?.currency || "USD";
  const results = [];

  for (let i = 0; i < payload.rows.length; i += 1) {
    const raw = payload.rows[i] || {};
    const errors = [];

    const title = String(raw.title || "").trim();
    const vendorName = String(raw.vendor || raw.vendorName || "").trim();
    const category = String(raw.category || "").trim();
    const billingFrequency = String(raw.billingFrequency || "yearly").trim().toLowerCase();
    const status = String(raw.status || "active").trim().toLowerCase();
    const amountRaw = Number(raw.amount);
    const noticeDays = raw.noticeDays !== undefined && raw.noticeDays !== "" ? Number(raw.noticeDays) : 30;
    const startDate = raw.startDate ? new Date(raw.startDate) : null;
    const renewalDate = raw.renewalDate ? new Date(raw.renewalDate) : null;

    if (title.length < 2) errors.push("Title is required (min 2 chars)");
    const matchedVendor = vendorByName.get(vendorName.toLowerCase());
    if (!matchedVendor) errors.push(`Vendor "${vendorName || "(empty)"}" not found in active vendors`);
    if (category.length < 2) errors.push("Category is required");
    if (!Contract.BILLING_FREQUENCIES.includes(billingFrequency)) {
      errors.push("billingFrequency must be monthly, quarterly, yearly, or one_time");
    }
    if (!["draft", "active"].includes(status)) {
      errors.push("status must be draft or active");
    }
    if (!Number.isFinite(amountRaw) || amountRaw < 0 || !Number.isInteger(amountRaw)) {
      errors.push("amount must be a non-negative integer in minor units");
    }
    if (!Number.isInteger(noticeDays) || noticeDays < 0 || noticeDays > 365) {
      errors.push("noticeDays must be 0..365");
    }
    if (!startDate || Number.isNaN(startDate.getTime())) {
      errors.push("Valid startDate (YYYY-MM-DD) is required");
    }
    if (status !== "draft" && billingFrequency !== "one_time" && (!renewalDate || Number.isNaN(renewalDate.getTime()))) {
      errors.push("Valid renewalDate is required for recurring active contracts");
    }

    results.push({
      rowNumber: i + 1,
      valid: errors.length === 0,
      errors,
      parsed:
        errors.length === 0
          ? {
              title,
              vendorId: matchedVendor._id,
              vendorName: matchedVendor.name,
              category,
              amount: amountRaw,
              currency: String(raw.currency || defaultCurrency).trim().toUpperCase(),
              billingFrequency,
              startDate,
              renewalDate,
              noticeDays,
              status,
            }
          : null,
    });
  }

  const validRows = results.filter((r) => r.valid);
  const errorCount = results.length - validRows.length;

  let createdCount = 0;
  if (!payload.preview && errorCount === 0) {
    for (const item of validRows) {
      await createContract({
        organizationId,
        userId,
        payload: item.parsed,
        skipReminderTrigger: true,
      });
      createdCount += 1;
    }
    if (createdCount > 0) {
      triggerOrgReminderCycle(organizationId);
    }
  }

  return {
    preview: Boolean(payload.preview),
    totalRows: results.length,
    validCount: validRows.length,
    errorCount,
    createdCount,
    results,
  };
}

async function recalculateContractRisk(contractId, organizationId) {
  const contract = await Contract.findOne({ _id: contractId, organizationId });
  if (!contract) return null;

  const docCount = await Document.countDocuments({ organizationId, contractId });
  const risk = calculateRisk({
    status: contract.status,
    renewalDate: contract.renewalDate,
    cancellationDeadline: contract.cancellationDeadline,
    ownerId: contract.ownerId,
    hasDocument: docCount > 0,
    autoRenew: contract.autoRenew,
    amount: contract.amount,
  });

  contract.riskScore = risk.riskScore;
  contract.riskLevel = risk.riskLevel;
  contract.riskReasons = risk.riskReasons;
  await contract.save();
  return contract;
}

module.exports = {
  getContractMeta,
  listContracts,
  exportContractsCsv,
  createContract,
  getContractById,
  updateContract,
  duplicateContract,
  archiveContract,
  deleteDraftContract,
  bulkActionContracts,
  getContractHistory,
  importContractsCsv,
  recalculateContractRisk,
};
