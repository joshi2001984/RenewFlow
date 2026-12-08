const express = require("express");
const rateLimit = require("express-rate-limit");
const validate = require("../../middleware/validate");
const { registerSchema, loginSchema } = require("./auth.validation");
const authController = require("./auth.controller");

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many authentication attempts. Please try again later.",
      errors: [],
    });
  },
});

router.post("/register", authLimiter, validate({ body: registerSchema }), authController.register);
router.post("/login", authLimiter, validate({ body: loginSchema }), authController.login);
router.post("/logout", authController.logout);

module.exports = router;
