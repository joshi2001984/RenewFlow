const express = require("express");
const rateLimit = require("express-rate-limit");
const { authenticate } = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  resendVerificationSchema,
} = require("../validations/authValidation");
const { switchOrganizationSchema } = require("../validations/meValidation");
const authController = require("../controllers/authController");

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

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many password reset requests. Please try again later.",
      errors: [],
    });
  },
});

router.post("/register", authLimiter, validate({ body: registerSchema }), authController.register);
router.post(
  "/verify-email",
  resetLimiter,
  validate({ body: verifyEmailSchema }),
  authController.verifyEmail
);
router.post(
  "/resend-verification-otp",
  resetLimiter,
  validate({ body: resendVerificationSchema }),
  authController.resendVerificationOtp
);
router.post("/login", authLimiter, validate({ body: loginSchema }), authController.login);
router.post("/logout", authController.logout);
router.post(
  "/forgot-password",
  resetLimiter,
  validate({ body: forgotPasswordSchema }),
  authController.forgotPassword
);
router.post(
  "/reset-password",
  resetLimiter,
  validate({ body: resetPasswordSchema }),
  authController.resetPassword
);
router.post(
  "/switch-organization",
  authenticate,
  validate({ body: switchOrganizationSchema }),
  authController.switchOrganization
);

module.exports = router;
