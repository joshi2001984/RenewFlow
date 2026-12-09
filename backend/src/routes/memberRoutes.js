const express = require("express");
const { authenticate, resolveOrganization, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { idParamSchema } = require("../validations/commonValidation");
const { updateMemberSchema } = require("../validations/teamValidation");
const teamController = require("../controllers/teamController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get("/", teamController.listMembers);
router.patch(
  "/:id",
  authorize("Admin"),
  validate({ params: idParamSchema, body: updateMemberSchema }),
  teamController.updateMember
);

module.exports = router;
