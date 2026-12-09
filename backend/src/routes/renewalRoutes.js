const express = require("express");
const { authenticate, resolveOrganization } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { listRenewalsQuerySchema } = require("../validations/renewalValidation");
const renewalController = require("../controllers/renewalController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get(
  "/",
  validate({ query: listRenewalsQuerySchema }),
  renewalController.listRenewals
);

module.exports = router;
