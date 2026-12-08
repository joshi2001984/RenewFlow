const express = require("express");
const { authenticate, resolveOrganization } = require("../../middleware/auth");
const authController = require("./auth.controller");

const router = express.Router();

router.get("/", authenticate, resolveOrganization, authController.me);

module.exports = router;
