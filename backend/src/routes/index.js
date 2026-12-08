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

module.exports = router;
