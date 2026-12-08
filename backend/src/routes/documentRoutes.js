const express = require("express");
const { authenticate, resolveOrganization } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { idParamSchema } = require("../validations/commonValidation");
const documentController = require("../controllers/documentController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get(
  "/:id/download",
  validate({ params: idParamSchema }),
  documentController.download
);
router.delete(
  "/:id",
  validate({ params: idParamSchema }),
  documentController.remove
);

module.exports = router;
