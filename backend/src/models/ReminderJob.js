const mongoose = require("mongoose");

const REMINDER_TYPES = [
  "renewal_90d",
  "renewal_60d",
  "renewal_30d",
  "renewal_custom",
  "cancellation_urgent",
];

const REMINDER_STATUSES = ["pending", "sent", "failed", "skipped"];

const reminderJobSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contract",
      required: true,
    },
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reminderType: {
      type: String,
      enum: REMINDER_TYPES,
      required: true,
    },
    targetDate: {
      type: Date,
      required: true,
    },
    scheduledFor: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: REMINDER_STATUSES,
      default: "pending",
    },
    attempts: {
      type: Number,
      default: 0,
    },
    lastError: {
      type: String,
      default: "",
    },
    sentAt: {
      type: Date,
      default: null,
    },
    dedupeKey: {
      type: String,
      required: true,
      unique: true,
    },
  },
  { timestamps: true }
);

reminderJobSchema.index({ status: 1, scheduledFor: 1 });
reminderJobSchema.index({ organizationId: 1, contractId: 1, createdAt: -1 });

const ReminderJob = mongoose.model("ReminderJob", reminderJobSchema);
ReminderJob.REMINDER_TYPES = REMINDER_TYPES;
ReminderJob.REMINDER_STATUSES = REMINDER_STATUSES;

module.exports = ReminderJob;
