const express = require("express");
const { authenticate, resolveOrganization } = require("../middleware/auth");
const authController = require("../controllers/authController");

const router = express.Router();

router.get("/", authenticate, resolveOrganization, authController.me);

module.exports = router;
