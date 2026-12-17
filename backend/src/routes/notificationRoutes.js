const express = require("express");
const { authenticate, resolveOrganization } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { idParamSchema } = require("../validations/commonValidation");
const { listNotificationsQuerySchema } = require("../validations/notificationValidation");
const notificationController = require("../controllers/notificationController");

const router = express.Router();

router.use(authenticate, resolveOrganization);

router.get(
  "/stream",
  notificationController.stream
);
router.get(
  "/",
  validate({ query: listNotificationsQuerySchema }),
  notificationController.list
);
router.post("/read-all", notificationController.markAllRead);
router.patch(
  "/:id/read",
  validate({ params: idParamSchema }),
  notificationController.markRead
);
router.delete(
  "/:id",
  validate({ params: idParamSchema }),
  notificationController.remove
);

module.exports = router;
