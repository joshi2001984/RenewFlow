const { sendSuccess } = require("../utils/apiResponse");
const notificationService = require("../services/notificationService");
const { registerSseClient } = require("../utils/notificationStream");

async function list(req, res) {
  const query = req.validated?.query || req.query;
  const data = await notificationService.listNotifications({
    organizationId: req.organizationId,
    userId: req.user._id,
    query,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Notifications loaded",
  });
}

async function markRead(req, res) {
  const params = req.validated?.params || req.params;
  const item = await notificationService.markNotificationRead({
    organizationId: req.organizationId,
    userId: req.user._id,
    notificationId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: item,
    message: "Notification marked as read",
  });
}

async function markAllRead(req, res) {
  const result = await notificationService.markAllNotificationsRead({
    organizationId: req.organizationId,
    userId: req.user._id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "All notifications marked as read",
  });
}

async function remove(req, res) {
  const params = req.validated?.params || req.params;
  await notificationService.deleteNotification({
    organizationId: req.organizationId,
    userId: req.user._id,
    notificationId: params.id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: "Notification deleted",
  });
}

function stream(req, res) {
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }

  const unregister = registerSseClient({
    organizationId: req.organizationId,
    userId: req.user._id,
    res,
  });

  res.write(
    `event: connected\ndata: ${JSON.stringify({
      organizationId: req.organizationId,
      userId: req.user._id,
      connectedAt: new Date().toISOString(),
    })}\n\n`
  );

  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
      unregister();
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    unregister();
  });
}

module.exports = {
  list,
  stream,
  markRead,
  markAllRead,
  remove,
};
