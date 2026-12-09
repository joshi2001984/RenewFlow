const AuditLog = require("../models/AuditLog");

async function listAuditLogs({ organizationId, query }) {
  const filter = { organizationId };

  if (query.entityType && query.entityType !== "all") {
    filter.entityType = query.entityType;
  }
  if (query.action) {
    filter.action = query.action;
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate("actorId", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items: items.map((a) => ({
      id: a._id,
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      actor: a.actorId
        ? { id: a.actorId._id, name: a.actorId.name, email: a.actorId.email }
        : null,
      before: a.before,
      after: a.after,
      createdAt: a.createdAt,
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

module.exports = {
  listAuditLogs,
};
