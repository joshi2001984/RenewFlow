const express = require("express");
const multer = require("multer");
const { authenticate, resolveOrganization, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const { idParamSchema } = require("../validations/commonValidation");
const {
  listContractsQuerySchema,
  createContractSchema,
  updateContractSchema,
  bulkContractsSchema,
  importContractsSchema,
  createCommentSchema,
} = require("../validations/contractValidation");
const contractController = require("../controllers/contractController");
const documentController = require("../controllers/documentController");
const commentController = require("../controllers/commentController");
const renewalController = require("../controllers/renewalController");
const { createOrUpdateRenewalRequestSchema } = require("../validations/renewalValidation");

const router = express.Router();

const uploadPdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const isPdfMime = file.mimetype === "application/pdf";
    const isPdfExt = (file.originalname || "").toLowerCase().endsWith(".pdf");
    if (!isPdfMime && !isPdfExt) {
      return cb(new AppError("Only PDF files are supported", 400));
    }
    return cb(null, true);
  },
});

router.use(authenticate, resolveOrganization);

router.get("/meta", contractController.meta);
router.get(
  "/export",
  validate({ query: listContractsQuerySchema }),
  contractController.exportCsv
);
router.post(
  "/import",
  authorize("Admin", "Finance"),
  validate({ body: importContractsSchema }),
  contractController.importCsv
);
router.patch(
  "/bulk",
  authorize("Admin", "Finance"),
  validate({ body: bulkContractsSchema }),
  contractController.bulkAction
);

router.get(
  "/",
  validate({ query: listContractsQuerySchema }),
  contractController.list
);
router.post(
  "/",
  validate({ body: createContractSchema }),
  contractController.create
);
router.get(
  "/:id",
  validate({ params: idParamSchema }),
  contractController.getOne
);
router.patch(
  "/:id",
  authorize("Admin", "Finance"),
  validate({ params: idParamSchema, body: updateContractSchema }),
  contractController.update
);
router.post(
  "/:id/duplicate",
  validate({ params: idParamSchema }),
  contractController.duplicate
);
router.patch(
  "/:id/archive",
  authorize("Admin", "Finance"),
  validate({ params: idParamSchema }),
  contractController.archive
);
router.delete(
  "/:id",
  authorize("Admin", "Finance"),
  validate({ params: idParamSchema }),
  contractController.removeDraft
);
router.get(
  "/:id/history",
  validate({ params: idParamSchema }),
  contractController.history
);

// Documents on contract
router.get(
  "/:id/documents",
  validate({ params: idParamSchema }),
  documentController.listForContract
);
router.post(
  "/:id/documents",
  validate({ params: idParamSchema }),
  uploadPdf.single("file"),
  documentController.upload
);

// Comments on contract
router.get(
  "/:id/comments",
  validate({ params: idParamSchema }),
  commentController.listForContract
);
router.post(
  "/:id/comments",
  validate({ params: idParamSchema, body: createCommentSchema }),
  commentController.create
);

// Renewal / cancellation request on contract
router.post(
  "/:id/renewal-requests",
  validate({ params: idParamSchema, body: createOrUpdateRenewalRequestSchema }),
  renewalController.submitForContract
);

module.exports = router;
