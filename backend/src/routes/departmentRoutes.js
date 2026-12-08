const express = require("express");
const { authenticate, resolveOrganization, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { idParamSchema } = require("../validations/commonValidation");
const {
  listDepartmentsQuerySchema,
  createDepartmentSchema,
  updateDepartmentSchema,
} = require("../validations/departmentValidation");
const departmentController = require("../controllers/departmentController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get(
  "/",
  validate({ query: listDepartmentsQuerySchema }),
  departmentController.list
);
router.post(
  "/",
  authorize("Admin"),
  validate({ body: createDepartmentSchema }),
  departmentController.create
);
router.patch(
  "/:id",
  authorize("Admin"),
  validate({ params: idParamSchema, body: updateDepartmentSchema }),
  departmentController.update
);
router.delete(
  "/:id",
  authorize("Admin"),
  validate({ params: idParamSchema }),
  departmentController.archive
);

module.exports = router;
