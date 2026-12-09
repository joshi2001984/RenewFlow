const express = require("express");
const { authenticate, resolveOrganization, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { idParamSchema } = require("../validations/commonValidation");
const {
  listApprovalRequestsQuerySchema,
  createOrUpdateRenewalRequestSchema,
  approveRequestSchema,
  rejectRequestSchema,
  requestChangesSchema,
} = require("../validations/renewalValidation");
const renewalController = require("../controllers/renewalController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get(
  "/",
  validate({ query: listApprovalRequestsQuerySchema }),
  renewalController.listRequests
);
router.get(
  "/:id",
  validate({ params: idParamSchema }),
  renewalController.getRequest
);
router.patch(
  "/:id/resubmit",
  validate({ params: idParamSchema, body: createOrUpdateRenewalRequestSchema }),
  renewalController.resubmit
);
router.post(
  "/:id/approve",
  authorize("Admin", "Finance"),
  validate({ params: idParamSchema, body: approveRequestSchema }),
  renewalController.approve
);
router.post(
  "/:id/reject",
  authorize("Admin", "Finance"),
  validate({ params: idParamSchema, body: rejectRequestSchema }),
  renewalController.reject
);
router.post(
  "/:id/request-changes",
  authorize("Admin", "Finance"),
  validate({ params: idParamSchema, body: requestChangesSchema }),
  renewalController.requestChanges
);
router.post(
  "/:id/complete",
  authorize("Admin", "Finance"),
  validate({ params: idParamSchema }),
  renewalController.complete
);

module.exports = router;
