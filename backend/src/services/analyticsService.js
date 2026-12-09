const mongoose = require("mongoose");
const Contract = require("../models/Contract");
const AuditLog = require("../models/AuditLog");
const Organization = require("../models/Organization");
const { MS_PER_DAY } = require("../utils/contractLogic");
const { escapeCsvCell } = require("../utils/queryUtils");

async function getDashboardSummary(organizationId) {
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * MS_PER_DAY);
  const activeStatuses = ["active", "pending_renewal"];

  const [
    org,
    activeContractsCount,
    draftContractsCount,
    upcomingRenewals30Count,
    highRiskCount,
    spendAgg,
    oneTimeAgg,
    spendByCategoryRaw,
    upcomingRenewalsRaw,
    renewalsWindowRaw,
    recentActivityRaw,
  ] = await Promise.all([
    Organization.findById(organizationId).select("currency timezone"),
    Contract.countDocuments({ organizationId, status: { $in: activeStatuses } }),
    Contract.countDocuments({ organizationId, status: "draft" }),
    Contract.countDocuments({
      organizationId,
      status: { $in: activeStatuses },
      renewalDate: { $gte: now, $lte: in30Days },
    }),
    Contract.countDocuments({
      organizationId,
      status: { $in: activeStatuses },
      riskLevel: "high",
    }),
    Contract.aggregate([
      {
        $match: {
          organizationId,
          status: { $in: activeStatuses },
          billingFrequency: { $ne: "one_time" },
        },
      },
      { $group: { _id: null, total: { $sum: "$annualizedAmount" } } },
    ]),
    Contract.aggregate([
      {
        $match: {
          organizationId,
          status: { $in: activeStatuses },
          billingFrequency: "one_time",
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Contract.aggregate([
      {
        $match: {
          organizationId,
          status: { $in: activeStatuses },
          billingFrequency: { $ne: "one_time" },
        },
      },
      {
        $group: {
          _id: "$category",
          annualizedAmount: { $sum: "$annualizedAmount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { annualizedAmount: -1 } },
      { $limit: 8 },
    ]),
    Contract.find({
      organizationId,
      status: { $in: activeStatuses },
      renewalDate: { $ne: null, $gte: new Date(now.getTime() - 7 * MS_PER_DAY) },
    })
      .populate("vendorId", "name")
      .sort({ renewalDate: 1 })
      .limit(6),
    Contract.find({
      organizationId,
      status: { $in: activeStatuses },
      renewalDate: {
        $gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
        $lte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 6, 0, 23, 59, 59)),
      },
    }).select("renewalDate annualizedAmount"),
    AuditLog.find({ organizationId })
      .populate("actorId", "name email")
      .sort({ createdAt: -1 })
      .limit(8),
  ]);

  // Group renewals across next 6 calendar months (UTC)
  const monthBuckets = [];
  const bucketMap = new Map();
  for (let i = 0; i < 6; i += 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
    const entry = { key, label, count: 0, annualizedAmount: 0 };
    monthBuckets.push(entry);
    bucketMap.set(key, entry);
  }
  for (const item of renewalsWindowRaw) {
    if (!item.renewalDate) continue;
    const d = new Date(item.renewalDate);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.count += 1;
      bucket.annualizedAmount += item.annualizedAmount || 0;
    }
  }

  return {
    currency: org?.currency || "USD",
    timezone: org?.timezone || "UTC",
    kpis: {
      activeContractsCount,
      draftContractsCount,
      upcomingRenewals30Count,
      highRiskCount,
      totalAnnualizedSpend: spendAgg[0]?.total || 0,
      oneTimeSpendTotal: oneTimeAgg[0]?.total || 0,
    },
    spendByCategory: spendByCategoryRaw.map((c) => ({
      category: c._id || "Uncategorized",
      annualizedAmount: c.annualizedAmount,
      count: c.count,
    })),
    renewalsByMonth: monthBuckets,
    upcomingRenewals: upcomingRenewalsRaw.map((c) => ({
      id: c._id,
      title: c.title,
      vendorName: c.vendorId?.name || "Vendor",
      renewalDate: c.renewalDate,
      cancellationDeadline: c.cancellationDeadline,
      amount: c.amount,
      annualizedAmount: c.annualizedAmount,
      currency: c.currency,
      riskLevel: c.riskLevel,
      riskScore: c.riskScore,
    })),
    recentActivity: recentActivityRaw.map((log) => ({
      id: log._id,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      actorName: log.actorId?.name || "System",
      createdAt: log.createdAt,
    })),
  };
}

function buildAnalyticsContractFilter(organizationId, query = {}) {
  const filter = {
    organizationId,
    status: { $in: ["active", "pending_renewal"] },
  };

  if (query.category && query.category !== "all") {
    filter.category = query.category;
  }
  if (query.vendorId && mongoose.Types.ObjectId.isValid(query.vendorId)) {
    filter.vendorId = new mongoose.Types.ObjectId(query.vendorId);
  }
  if (query.departmentId && mongoose.Types.ObjectId.isValid(query.departmentId)) {
    filter.departmentId = new mongoose.Types.ObjectId(query.departmentId);
  }
  if (query.startDate || query.endDate) {
    filter.renewalDate = {};
    if (query.startDate && !Number.isNaN(new Date(query.startDate).getTime())) {
      filter.renewalDate.$gte = new Date(query.startDate);
    }
    if (query.endDate && !Number.isNaN(new Date(query.endDate).getTime())) {
      const end = new Date(query.endDate);
      end.setUTCHours(23, 59, 59, 999);
      filter.renewalDate.$lte = end;
    }
    if (Object.keys(filter.renewalDate).length === 0) {
      delete filter.renewalDate;
    }
  }

  return filter;
}

async function getSpendAnalytics(organizationId, query = {}) {
  const filter = buildAnalyticsContractFilter(organizationId, query);
  const [org, contracts] = await Promise.all([
    Organization.findById(organizationId).select("currency timezone"),
    Contract.find(filter)
      .populate("vendorId", "name")
      .populate("departmentId", "name"),
  ]);

  let recurringAnnualSpend = 0;
  let oneTimeSpend = 0;
  const catMap = new Map();
  const vendorMap = new Map();
  const deptMap = new Map();

  for (const c of contracts) {
    const isOneTime = c.billingFrequency === "one_time";
    const ann = isOneTime ? 0 : c.annualizedAmount || 0;
    if (isOneTime) oneTimeSpend += c.amount || 0;
    else recurringAnnualSpend += ann;

    const catKey = c.category || "Uncategorized";
    const prevCat = catMap.get(catKey) || { name: catKey, annualizedAmount: 0, count: 0 };
    prevCat.annualizedAmount += ann;
    prevCat.count += 1;
    catMap.set(catKey, prevCat);

    const vName = c.vendorId?.name || "Vendor";
    const vKey = String(c.vendorId?._id || vName);
    const prevV = vendorMap.get(vKey) || { id: vKey, name: vName, annualizedAmount: 0, count: 0 };
    prevV.annualizedAmount += ann;
    prevV.count += 1;
    vendorMap.set(vKey, prevV);

    const dName = c.departmentId?.name || "Unassigned";
    const dKey = String(c.departmentId?._id || "unassigned");
    const prevD = deptMap.get(dKey) || { id: dKey, name: dName, annualizedAmount: 0, count: 0 };
    prevD.annualizedAmount += ann;
    prevD.count += 1;
    deptMap.set(dKey, prevD);
  }

  return {
    currency: org?.currency || "USD",
    timezone: org?.timezone || "UTC",
    totals: {
      contractsCount: contracts.length,
      recurringAnnualSpend,
      oneTimeSpend,
    },
    byCategory: Array.from(catMap.values()).sort((a, b) => b.annualizedAmount - a.annualizedAmount),
    byVendor: Array.from(vendorMap.values())
      .sort((a, b) => b.annualizedAmount - a.annualizedAmount)
      .slice(0, 10),
    byDepartment: Array.from(deptMap.values()).sort(
      (a, b) => b.annualizedAmount - a.annualizedAmount
    ),
  };
}

async function getRenewalAnalytics(organizationId, query = {}) {
  const filter = buildAnalyticsContractFilter(organizationId, query);
  const now = new Date();
  const [org, contracts] = await Promise.all([
    Organization.findById(organizationId).select("currency timezone"),
    Contract.find(filter)
      .populate("vendorId", "name")
      .populate("departmentId", "name")
      .sort({ renewalDate: 1 }),
  ]);

  const byRiskLevel = {
    high: { count: 0, annualizedAmount: 0 },
    medium: { count: 0, annualizedAmount: 0 },
    low: { count: 0, annualizedAmount: 0 },
  };

  const monthBuckets = [];
  const bucketMap = new Map();
  for (let i = 0; i < 12; i += 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
    const entry = { key, label, count: 0, annualizedAmount: 0 };
    monthBuckets.push(entry);
    bucketMap.set(key, entry);
  }

  for (const c of contracts) {
    const r = byRiskLevel[c.riskLevel] || byRiskLevel.low;
    r.count += 1;
    r.annualizedAmount += c.annualizedAmount || 0;

    if (c.renewalDate) {
      const d = new Date(c.renewalDate);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.count += 1;
        bucket.annualizedAmount += c.annualizedAmount || 0;
      }
    }
  }

  return {
    currency: org?.currency || "USD",
    timezone: org?.timezone || "UTC",
    byRiskLevel,
    forecast12Months: monthBuckets,
    items: contracts.map((c) => ({
      id: c._id,
      title: c.title,
      vendorName: c.vendorId?.name || "Vendor",
      departmentName: c.departmentId?.name || "Unassigned",
      category: c.category,
      amount: c.amount,
      annualizedAmount: c.annualizedAmount,
      currency: c.currency,
      billingFrequency: c.billingFrequency,
      renewalDate: c.renewalDate,
      cancellationDeadline: c.cancellationDeadline,
      riskLevel: c.riskLevel,
      riskScore: c.riskScore,
    })),
  };
}

async function exportAnalyticsCsv(organizationId, query = {}) {
  const filter = buildAnalyticsContractFilter(organizationId, query);
  const contracts = await Contract.find(filter)
    .populate("vendorId", "name")
    .populate("departmentId", "name")
    .sort({ renewalDate: 1 })
    .limit(2000);

  const headers = [
    "Title",
    "Vendor",
    "Department",
    "Category",
    "Billing Frequency",
    "Currency",
    "Amount (Minor Units)",
    "Annualized Spend (Minor Units)",
    "Renewal Date",
    "Cancellation Deadline",
    "Risk Level",
    "Risk Score",
  ];

  const rows = contracts.map((c) =>
    [
      c.title,
      c.vendorId?.name || "",
      c.departmentId?.name || "",
      c.category,
      c.billingFrequency,
      c.currency,
      c.amount,
      c.annualizedAmount,
      c.renewalDate ? new Date(c.renewalDate).toISOString().slice(0, 10) : "",
      c.cancellationDeadline ? new Date(c.cancellationDeadline).toISOString().slice(0, 10) : "",
      c.riskLevel,
      c.riskScore,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}

module.exports = {
  getDashboardSummary,
  getSpendAnalytics,
  getRenewalAnalytics,
  exportAnalyticsCsv,
};
