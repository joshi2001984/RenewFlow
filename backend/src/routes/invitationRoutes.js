const express = require("express");
const rateLimit = require("express-rate-limit");
const { authenticate, resolveOrganization, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { idParamSchema } = require("../validations/commonValidation");
const {
  createInvitationSchema,
  acceptInvitationSchema,
} = require("../validations/teamValidation");
const teamController = require("../controllers/teamController");

const router = express.Router();

const inviteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many invitation requests. Please try again later.",
      errors: [],
    });
  },
});

// Public preview & accept routes
router.get("/preview", teamController.previewInvite);
router.post(
  "/accept",
  inviteLimiter,
  validate({ body: acceptInvitationSchema }),
  teamController.acceptInvite
);

// Protected Admin invitation routes
router.use(authenticate, resolveOrganization, authorize("Admin"));

router.post(
  "/",
  inviteLimiter,
  validate({ body: createInvitationSchema }),
  teamController.createInvite
);
router.post(
  "/:id/resend",
  inviteLimiter,
  validate({ params: idParamSchema }),
  teamController.resendInvite
);
router.delete(
  "/:id",
  validate({ params: idParamSchema }),
  teamController.revokeInvite
);

module.exports = router;
