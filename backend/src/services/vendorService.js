const Vendor = require("../models/Vendor");
const Contract = require("../models/Contract");
const AppError = require("../utils/AppError");
const { escapeRegex, escapeCsvCell } = require("../utils/queryUtils");
const { MS_PER_DAY } = require("../utils/contractLogic");

const SORT_FIELDS = new Set(["name", "category", "status", "createdAt", "updatedAt"]);

function formatVendor(vendor) {
  return {
    id: vendor._id,
    organizationId: vendor.organizationId,
    name: vendor.name,
    website: vendor.website,
    category: vendor.category,
    contact: {
      name: vendor.contact?.name || "",
      email: vendor.contact?.email || "",
      phone: vendor.contact?.phone || "",
    },
    notes: vendor.notes || "",
    status: vendor.status,
    createdAt: vendor.createdAt,
    updatedAt: vendor.updatedAt,
  };
}

function buildVendorFilter({ organizationId, search = "", category = "", status = "active" }) {
  const filter = { organizationId };

  if (status && status !== "all") {
    filter.status = status;
  }

  if (category && category !== "all") {
    filter.category = category;
  }

  if (search) {
    const regex = { $regex: escapeRegex(search), $options: "i" };
    filter.$or = [
      { name: regex },
      { category: regex },
      { "contact.name": regex },
      { "contact.email": regex },
    ];
  }

  return filter;
}

function buildVendorSort(sortBy = "createdAt", sortOrder = "desc") {
  const field = SORT_FIELDS.has(sortBy) ? sortBy : "createdAt";
  const dir = sortOrder === "asc" ? 1 : -1;
  return { [field]: dir, _id: dir };
}

async function listVendors({ organizationId, query }) {
  const { search, category, status, sortBy, sortOrder, page, limit } = query;
  const filter = buildVendorFilter({ organizationId, search, category, status });
  const sort = buildVendorSort(sortBy, sortOrder);
  const skip = (page - 1) * limit;

  const [items, total, categories, activeCount, archivedCount] = await Promise.all([
    Vendor.find(filter).sort(sort).skip(skip).limit(limit),
    Vendor.countDocuments(filter),
    Vendor.distinct("category", { organizationId }),
    Vendor.countDocuments({ organizationId, status: "active" }),
    Vendor.countDocuments({ organizationId, status: "archived" }),
  ]);

  return {
    items: items.map(formatVendor),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    categories: categories.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    counts: {
      active: activeCount,
      archived: archivedCount,
      all: activeCount + archivedCount,
    },
  };
}

async function exportVendorsCsv({ organizationId, query }) {
  const { search, category, status, sortBy, sortOrder } = query;
  const filter = buildVendorFilter({ organizationId, search, category, status });
  const sort = buildVendorSort(sortBy, sortOrder);

  const items = await Vendor.find(filter).sort(sort).limit(2000);
  const headers = [
    "Name",
    "Category",
    "Status",
    "Website",
    "Contact Name",
    "Contact Email",
    "Contact Phone",
    "Notes",
    "Created At",
  ];

  const rows = items.map((v) =>
    [
      v.name,
      v.category,
      v.status,
      v.website,
      v.contact?.name || "",
      v.contact?.email || "",
      v.contact?.phone || "",
      v.notes || "",
      v.createdAt ? new Date(v.createdAt).toISOString() : "",
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}

async function createVendor({ organizationId, userId, payload }) {
  const normalizedName = payload.name.trim().toLowerCase();
  const existing = await Vendor.findOne({ organizationId, normalizedName });
  if (existing) {
    throw new AppError("A vendor with this name already exists in your workspace", 409);
  }

  const vendor = await Vendor.create({
    organizationId,
    name: payload.name.trim(),
    normalizedName,
    website: payload.website || "",
    category: payload.category.trim(),
    contact: {
      name: payload.contact?.name || "",
      email: payload.contact?.email || "",
      phone: payload.contact?.phone || "",
    },
    notes: payload.notes || "",
    createdBy: userId,
    updatedBy: userId,
  });

  return formatVendor(vendor);
}

async function getVendorById({ organizationId, vendorId }) {
  const vendor = await Vendor.findOne({ _id: vendorId, organizationId });
  if (!vendor) {
    throw new AppError("Vendor not found", 404);
  }

  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * MS_PER_DAY);
  const contracts = await Contract.find({ organizationId, vendorId })
    .sort({ renewalDate: 1, createdAt: -1 })
    .select("title status amount annualizedAmount currency billingFrequency renewalDate riskLevel");

  const activeContracts = contracts.filter((c) =>
    ["active", "pending_renewal"].includes(c.status)
  );
  const annualizedSpend = activeContracts.reduce(
    (sum, c) => sum + (c.annualizedAmount || 0),
    0
  );
  const upcomingRenewalsCount = activeContracts.filter(
    (c) => c.renewalDate && c.renewalDate >= now && c.renewalDate <= in30Days
  ).length;

  return {
    vendor: formatVendor(vendor),
    summary: {
      contractCount: contracts.length,
      activeContractsCount: activeContracts.length,
      annualizedSpend,
      upcomingRenewalsCount,
    },
    contracts: contracts.map((c) => ({
      id: c._id,
      title: c.title,
      status: c.status,
      amount: c.amount,
      annualizedAmount: c.annualizedAmount,
      currency: c.currency,
      billingFrequency: c.billingFrequency,
      renewalDate: c.renewalDate,
      riskLevel: c.riskLevel,
    })),
  };
}

async function updateVendor({ organizationId, userId, vendorId, payload }) {
  const vendor = await Vendor.findOne({ _id: vendorId, organizationId });
  if (!vendor) {
    throw new AppError("Vendor not found", 404);
  }

  if (payload.name !== undefined) {
    const normalizedName = payload.name.trim().toLowerCase();
    const duplicate = await Vendor.findOne({
      organizationId,
      normalizedName,
      _id: { $ne: vendor._id },
    });
    if (duplicate) {
      throw new AppError("Another vendor with this name already exists in your workspace", 409);
    }
    vendor.name = payload.name.trim();
    vendor.normalizedName = normalizedName;
  }

  if (payload.website !== undefined) vendor.website = payload.website;
  if (payload.category !== undefined) vendor.category = payload.category.trim();
  if (payload.notes !== undefined) vendor.notes = payload.notes;
  if (payload.status !== undefined) vendor.status = payload.status;

  if (payload.contact) {
    vendor.contact = {
      name: payload.contact.name ?? vendor.contact?.name ?? "",
      email: payload.contact.email ?? vendor.contact?.email ?? "",
      phone: payload.contact.phone ?? vendor.contact?.phone ?? "",
    };
  }

  vendor.updatedBy = userId;
  await vendor.save();

  return formatVendor(vendor);
}

async function archiveVendor({ organizationId, userId, vendorId }) {
  const vendor = await Vendor.findOne({ _id: vendorId, organizationId });
  if (!vendor) {
    throw new AppError("Vendor not found", 404);
  }

  vendor.status = "archived";
  vendor.updatedBy = userId;
  await vendor.save();

  return formatVendor(vendor);
}

module.exports = {
  listVendors,
  exportVendorsCsv,
  createVendor,
  getVendorById,
  updateVendor,
  archiveVendor,
};
