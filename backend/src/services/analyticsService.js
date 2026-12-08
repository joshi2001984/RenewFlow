const Contract = require("../models/Contract");
const AuditLog = require("../models/AuditLog");
const Organization = require("../models/Organization");
const { MS_PER_DAY } = require("../utils/contractLogic");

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

module.exports = {
  getDashboardSummary,
};
