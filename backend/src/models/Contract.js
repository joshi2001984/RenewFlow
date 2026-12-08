const mongoose = require("mongoose");

const BILLING_FREQUENCIES = ["monthly", "quarterly", "yearly", "one_time"];
const CONTRACT_STATUSES = [
  "draft",
  "active",
  "pending_renewal",
  "cancelled",
  "archived",
];
const RISK_LEVELS = ["low", "medium", "high"];

const contractSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    // Stored as integer minor units (e.g., cents / paise) to avoid floating-point arithmetic
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      default: "USD",
    },
    billingFrequency: {
      type: String,
      enum: BILLING_FREQUENCIES,
      required: true,
      default: "yearly",
    },
    paymentTerms: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "Net 30",
    },
    annualizedAmount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      default: null,
    },
    renewalDate: {
      type: Date,
      default: null,
    },
    noticeDays: {
      type: Number,
      required: true,
      min: 0,
      max: 365,
      default: 30,
    },
    cancellationDeadline: {
      type: Date,
      default: null,
    },
    autoRenew: {
      type: Boolean,
      default: true,
    },
    reminderDays: {
      type: [Number],
      default: [90, 60, 30],
    },
    status: {
      type: String,
      enum: CONTRACT_STATUSES,
      default: "active",
    },
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    riskLevel: {
      type: String,
      enum: RISK_LEVELS,
      default: "low",
    },
    riskReasons: {
      type: [String],
      default: [],
    },
    version: {
      type: Number,
      default: 1,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

contractSchema.index({ organizationId: 1, status: 1 });
contractSchema.index({ organizationId: 1, renewalDate: 1 });
contractSchema.index({ organizationId: 1, vendorId: 1 });
contractSchema.index({ organizationId: 1, ownerId: 1 });
contractSchema.index({ organizationId: 1, departmentId: 1 });

const Contract = mongoose.model("Contract", contractSchema);
Contract.BILLING_FREQUENCIES = BILLING_FREQUENCIES;
Contract.CONTRACT_STATUSES = CONTRACT_STATUSES;
Contract.RISK_LEVELS = RISK_LEVELS;

module.exports = Contract;
