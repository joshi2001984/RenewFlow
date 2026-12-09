const mongoose = require("mongoose");

const REQUEST_DECISIONS = ["renew", "cancel"];
const REQUEST_STATUSES = [
  "draft",
  "pending",
  "approved",
  "rejected",
  "changes_requested",
  "completed",
];

const requestCommentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const renewalRequestSchema = new mongoose.Schema(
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
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    decision: {
      type: String,
      enum: REQUEST_DECISIONS,
      required: true,
    },
    originalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    originalCurrency: {
      type: String,
      required: true,
      default: "USD",
    },
    originalBillingFrequency: {
      type: String,
      required: true,
    },
    originalRenewalDate: {
      type: Date,
      default: null,
    },
    proposedAmount: {
      type: Number,
      default: null,
      min: 0,
    },
    proposedTermMonths: {
      type: Number,
      default: null,
      min: 1,
      max: 120,
    },
    proposedBillingFrequency: {
      type: String,
      enum: ["monthly", "quarterly", "yearly", "one_time", null],
      default: null,
    },
    intendedCancellationDate: {
      type: Date,
      default: null,
    },
    noticeConfirmed: {
      type: Boolean,
      default: false,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: "pending",
    },
    approverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    rejectedAt: {
      type: Date,
      default: null,
    },
    decisionComment: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    comments: {
      type: [requestCommentSchema],
      default: [],
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

renewalRequestSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
renewalRequestSchema.index({ organizationId: 1, contractId: 1, createdAt: -1 });

const RenewalRequest = mongoose.model("RenewalRequest", renewalRequestSchema);
RenewalRequest.REQUEST_DECISIONS = REQUEST_DECISIONS;
RenewalRequest.REQUEST_STATUSES = REQUEST_STATUSES;

module.exports = RenewalRequest;
