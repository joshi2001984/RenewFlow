const express = require("express");
const { authenticate, resolveOrganization, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { idParamSchema } = require("../validations/commonValidation");
const {
  listVendorsQuerySchema,
  createVendorSchema,
  updateVendorSchema,
} = require("../validations/vendorValidation");
const vendorController = require("../controllers/vendorController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get(
  "/",
  validate({ query: listVendorsQuerySchema }),
  vendorController.list
);
router.get(
  "/export",
  validate({ query: listVendorsQuerySchema }),
  vendorController.exportCsv
);
router.post(
  "/",
  authorize("Admin", "Finance"),
  validate({ body: createVendorSchema }),
  vendorController.create
);
router.get(
  "/:id",
  validate({ params: idParamSchema }),
  vendorController.getOne
);
router.patch(
  "/:id",
  authorize("Admin", "Finance"),
  validate({ params: idParamSchema, body: updateVendorSchema }),
  vendorController.update
);
router.patch(
  "/:id/archive",
  authorize("Admin", "Finance"),
  validate({ params: idParamSchema }),
  vendorController.archive
);

module.exports = router;
