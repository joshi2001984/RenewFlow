const { sendSuccess } = require("../utils/apiResponse");
const notificationService = require("../services/notificationService");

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

module.exports = {
  list,
  markRead,
  markAllRead,
  remove,
};
