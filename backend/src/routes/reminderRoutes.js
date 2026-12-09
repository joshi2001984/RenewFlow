const express = require("express");
const { authenticate, resolveOrganization, authorize } = require("../middleware/auth");
const reminderController = require("../controllers/reminderController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get("/jobs", authorize("Admin", "Finance"), reminderController.listJobs);
router.post("/run", authorize("Admin"), reminderController.runNow);

module.exports = router;
