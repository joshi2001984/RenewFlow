const express = require("express");
const { authenticate, resolveOrganization, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { updateOrganizationSchema } = require("../validations/organizationValidation");
const organizationController = require("../controllers/organizationController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get("/current", organizationController.getCurrent);
router.patch(
  "/current",
  authorize("Admin"),
  validate({ body: updateOrganizationSchema }),
  organizationController.updateCurrent
);

module.exports = router;
