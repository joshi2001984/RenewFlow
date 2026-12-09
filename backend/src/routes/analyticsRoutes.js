const express = require("express");
const { authenticate, resolveOrganization } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { analyticsFilterQuerySchema } = require("../validations/analyticsValidation");
const analyticsController = require("../controllers/analyticsController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get("/summary", analyticsController.summary);
router.get(
  "/spend",
  validate({ query: analyticsFilterQuerySchema }),
  analyticsController.spend
);
router.get(
  "/renewals",
  validate({ query: analyticsFilterQuerySchema }),
  analyticsController.renewals
);
router.get(
  "/export",
  validate({ query: analyticsFilterQuerySchema }),
  analyticsController.exportCsv
);

module.exports = router;
