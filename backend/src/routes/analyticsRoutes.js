const express = require("express");
const { authenticate, resolveOrganization } = require("../middleware/auth");
const analyticsController = require("../controllers/analyticsController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get("/summary", analyticsController.summary);

module.exports = router;
