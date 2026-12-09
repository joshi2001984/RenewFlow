const express = require("express");
const healthRoutes = require("./healthRoutes");
const authRoutes = require("./authRoutes");
const meRoutes = require("./meRoutes");
const organizationRoutes = require("./organizationRoutes");
const departmentRoutes = require("./departmentRoutes");
const vendorRoutes = require("./vendorRoutes");
const contractRoutes = require("./contractRoutes");
const documentRoutes = require("./documentRoutes");
const analyticsRoutes = require("./analyticsRoutes");
const renewalRoutes = require("./renewalRoutes");
const renewalRequestRoutes = require("./renewalRequestRoutes");
const notificationRoutes = require("./notificationRoutes");
const reminderRoutes = require("./reminderRoutes");
const memberRoutes = require("./memberRoutes");
const invitationRoutes = require("./invitationRoutes");
const auditRoutes = require("./auditRoutes");

const router = express.Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/me", meRoutes);
router.use("/organizations", organizationRoutes);
router.use("/departments", departmentRoutes);
router.use("/vendors", vendorRoutes);
router.use("/contracts", contractRoutes);
router.use("/documents", documentRoutes);
router.use("/analytics", analyticsRoutes);
router.use("/renewals", renewalRoutes);
router.use("/renewal-requests", renewalRequestRoutes);
router.use("/notifications", notificationRoutes);
router.use("/reminders", reminderRoutes);
router.use("/members", memberRoutes);
router.use("/invitations", invitationRoutes);
router.use("/audit-logs", auditRoutes);

module.exports = router;
