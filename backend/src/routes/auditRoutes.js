const express = require("express");
const { authenticate, resolveOrganization, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { auditLogsQuerySchema } = require("../validations/analyticsValidation");
const auditController = require("../controllers/auditController");

const router = express.Router();

router.use(authenticate, resolveOrganization, authorize("Admin", "Finance"));

router.get(
  "/",
  validate({ query: auditLogsQuerySchema }),
  auditController.list
);

module.exports = router;
