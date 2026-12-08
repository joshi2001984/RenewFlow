const mongoose = require("mongoose");

const departmentSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    normalizedName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["active", "archived"],
      default: "active",
    },
  },
  { timestamps: true }
);

departmentSchema.index({ organizationId: 1, normalizedName: 1 }, { unique: true });
departmentSchema.index({ organizationId: 1, status: 1, name: 1 });

module.exports = mongoose.model("Department", departmentSchema);
