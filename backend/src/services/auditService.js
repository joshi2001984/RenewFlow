const AuditLog = require("../models/AuditLog");

async function recordAuditLog({
  organizationId,
  actorId,
  action,
  entityType,
  entityId,
  before = null,
  after = null,
}) {
  return AuditLog.create({
    organizationId,
    actorId,
    action,
    entityType,
    entityId,
    before,
    after,
  });
}

module.exports = {
  recordAuditLog,
};
