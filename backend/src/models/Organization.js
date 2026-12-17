const mongoose = require("mongoose");

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    industry: {
      type: String,
      trim: true,
      default: "",
    },
    size: {
      type: String,
      trim: true,
      default: "",
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: "USD",
    },
    timezone: {
      type: String,
      trim: true,
      default: "UTC",
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    settings: {
      reminderDays: {
        type: [Number],
        default: [90, 60, 30],
      },
      urgentNoticeDays: {
        type: Number,
        default: 7,
      },
      slackWebhookUrl: {
        type: String,
        trim: true,
        default: "",
      },
      teamsWebhookUrl: {
        type: String,
        trim: true,
        default: "",
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Organization", organizationSchema);
