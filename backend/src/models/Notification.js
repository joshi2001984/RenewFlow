const mongoose = require("mongoose");

const NOTIFICATION_TYPES = [
  "renewal_reminder",
  "cancellation_urgent",
  "approval_requested",
  "approval_decided",
  "contract_updated",
  "security_alert",
];

const NOTIFICATION_CATEGORIES = ["renewals", "approvals", "contracts", "security"];

const notificationSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },
    category: {
      type: String,
      enum: NOTIFICATION_CATEGORIES,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    relatedType: {
      type: String,
      enum: ["contract", "renewal_request", "membership"],
      default: "contract",
    },
    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    deepLink: {
      type: String,
      trim: true,
      default: "",
    },
    readAt: {
      type: Date,
      default: null,
    },
    dedupeKey: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ organizationId: 1, userId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index(
  { dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: { dedupeKey: { $type: "string" } },
  }
);

const Notification = mongoose.model("Notification", notificationSchema);
Notification.NOTIFICATION_TYPES = NOTIFICATION_TYPES;
Notification.NOTIFICATION_CATEGORIES = NOTIFICATION_CATEGORIES;

module.exports = Notification;
