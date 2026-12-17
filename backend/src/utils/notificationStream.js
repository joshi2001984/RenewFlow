const clientsByKey = new Map();

function buildKey(organizationId, userId) {
  return `${String(organizationId)}:${String(userId)}`;
}

function registerSseClient({ organizationId, userId, res }) {
  const key = buildKey(organizationId, userId);
  if (!clientsByKey.has(key)) {
    clientsByKey.set(key, new Set());
  }
  const set = clientsByKey.get(key);
  set.add(res);

  return () => {
    set.delete(res);
    if (set.size === 0) {
      clientsByKey.delete(key);
    }
  };
}

function pushNotificationEvent({ organizationId, userId, event, payload }) {
  const key = buildKey(organizationId, userId);
  const clients = clientsByKey.get(key);
  if (!clients || clients.size === 0) return;

  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(data);
    } catch {
      clients.delete(res);
    }
  }
}

module.exports = {
  registerSseClient,
  pushNotificationEvent,
};
