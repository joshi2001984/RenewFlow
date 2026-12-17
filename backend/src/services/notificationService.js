const Notification = require("../models/Notification");
const AppError = require("../utils/AppError");
const { pushNotificationEvent } = require("../utils/notificationStream");

function formatNotification(doc) {
  return {
    id: doc._id,
    type: doc.type,
    category: doc.category,
    title: doc.title,
    message: doc.message,
    relatedType: doc.relatedType,
    relatedId: doc.relatedId,
    deepLink: doc.deepLink || "",
    readAt: doc.readAt,
    isRead: Boolean(doc.readAt),
    createdAt: doc.createdAt,
  };
}

async function createNotification({
  organizationId,
  userId,
  type,
  category,
  title,
  message,
  relatedType = "contract",
  relatedId,
  deepLink = "",
  dedupeKey = null,
}) {
  try {
    const doc = await Notification.create({
      organizationId,
      userId,
      type,
      category,
      title,
      message,
      relatedType,
      relatedId,
      deepLink,
      ...(dedupeKey ? { dedupeKey } : {}),
    });
    const formatted = formatNotification(doc);
    pushNotificationEvent({
      organizationId,
      userId,
      event: "notification:new",
      payload: { notification: formatted },
    });
    return formatted;
  } catch (err) {
    if (err.code === 11000 && dedupeKey) {
      return null;
    }
    throw err;
  }
}

async function listNotifications({ organizationId, userId, query }) {
  const filter = { organizationId, userId };
  if (query.category && query.category !== "all") {
    filter.category = query.category;
  }
  if (query.unreadOnly) {
    filter.readAt = null;
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ organizationId, userId, readAt: null }),
  ]);

  return {
    items: items.map(formatNotification),
    unreadCount,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

async function markNotificationRead({ organizationId, userId, notificationId }) {
  const doc = await Notification.findOneAndUpdate(
    { _id: notificationId, organizationId, userId },
    { $set: { readAt: new Date() } },
    { returnDocument: "after" }
  );

  if (!doc) {
    throw new AppError("Notification not found", 404);
  }
  const formatted = formatNotification(doc);
  pushNotificationEvent({
    organizationId,
    userId,
    event: "notification:sync",
    payload: { action: "read", notificationId: doc._id },
  });
  return formatted;
}

async function markAllNotificationsRead({ organizationId, userId }) {
  const result = await Notification.updateMany(
    { organizationId, userId, readAt: null },
    { $set: { readAt: new Date() } }
  );
  pushNotificationEvent({
    organizationId,
    userId,
    event: "notification:sync",
    payload: { action: "read_all" },
  });
  return { modifiedCount: result.modifiedCount };
}

async function deleteNotification({ organizationId, userId, notificationId }) {
  const result = await Notification.deleteOne({
    _id: notificationId,
    organizationId,
    userId,
  });

  if (result.deletedCount === 0) {
    throw new AppError("Notification not found", 404);
  }
  pushNotificationEvent({
    organizationId,
    userId,
    event: "notification:sync",
    payload: { action: "deleted", notificationId },
  });
}

module.exports = {
  createNotification,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
};
