const express = require("express");
const { authenticate, resolveOrganization } = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  updateProfileSchema,
  changePasswordSchema,
} = require("../validations/meValidation");
const authController = require("../controllers/authController");

const router = express.Router();

router.get("/", authenticate, resolveOrganization, authController.me);
router.patch(
  "/profile",
  authenticate,
  resolveOrganization,
  validate({ body: updateProfileSchema }),
  authController.updateProfile
);
router.post(
  "/change-password",
  authenticate,
  resolveOrganization,
  validate({ body: changePasswordSchema }),
  authController.changePassword
);

module.exports = router;
