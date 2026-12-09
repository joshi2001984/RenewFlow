const { z } = require("zod");
const { objectIdString } = require("./commonValidation");

const optionalNullableDate = z
  .union([z.string().trim(), z.date(), z.null()])
  .optional()
  .refine(
    (val) => val === undefined || val === null || val === "" || !Number.isNaN(new Date(val).getTime()),
    "Invalid date value"
  )
  .transform((v) => {
    if (v === undefined) return undefined;
    return !v ? null : new Date(v);
  });

const listRenewalsQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(""),
  riskLevel: z.enum(["", "all", "low", "medium", "high"]).optional().default(""),
  windowDays: z.enum(["", "all", "overdue", "30", "60", "90"]).optional().default(""),
  decisionStatus: z
    .enum([
      "",
      "all",
      "none",
      "draft",
      "pending",
      "approved",
      "rejected",
      "changes_requested",
      "completed",
    ])
    .optional()
    .default(""),
});

const createOrUpdateRenewalRequestSchema = z
  .object({
    requestId: objectIdString.optional(),
    action: z.enum(["save_draft", "submit"]).optional().default("submit"),
    decision: z.enum(["renew", "cancel"]),
    proposedAmount: z.coerce
      .number()
      .int("Proposed amount must be an integer in minor units")
      .min(0)
      .nullable()
      .optional(),
    proposedTermMonths: z.coerce.number().int().min(1).max(120).nullable().optional(),
    proposedBillingFrequency: z
      .enum(["monthly", "quarterly", "yearly", "one_time"])
      .nullable()
      .optional(),
    intendedCancellationDate: optionalNullableDate,
    noticeConfirmed: z.boolean().optional().default(false),
    reason: z.string().trim().max(500).optional().default(""),
    notes: z.string().trim().max(1000).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.action === "submit") {
      if (data.reason.trim().length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["reason"],
          message: "Reason is required when submitting for approval",
        });
      }
      if (data.decision === "renew") {
        if (data.proposedAmount === undefined || data.proposedAmount === null) {
          ctx.addIssue({
            code: "custom",
            path: ["proposedAmount"],
            message: "Proposed renewal amount is required",
          });
        }
        if (!data.proposedTermMonths) {
          ctx.addIssue({
            code: "custom",
            path: ["proposedTermMonths"],
            message: "Proposed renewal term (months) is required",
          });
        }
      }
      if (data.decision === "cancel") {
        if (!data.intendedCancellationDate) {
          ctx.addIssue({
            code: "custom",
            path: ["intendedCancellationDate"],
            message: "Intended cancellation date is required",
          });
        }
        if (!data.noticeConfirmed) {
          ctx.addIssue({
            code: "custom",
            path: ["noticeConfirmed"],
            message: "Please confirm the cancellation notice requirement",
          });
        }
      }
    }
  });

const listApprovalRequestsQuerySchema = z.object({
  status: z
    .enum(["pending", "approved", "rejected", "changes_requested", "completed", "all"])
    .optional()
    .default("pending"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

const approveRequestSchema = z.object({
  comment: z.string().trim().max(500).optional().default(""),
});

const rejectRequestSchema = z.object({
  reason: z.string().trim().min(2, "Rejection reason is required").max(500),
});

const requestChangesSchema = z.object({
  comment: z.string().trim().min(2, "Please describe the requested changes").max(500),
});

module.exports = {
  listRenewalsQuerySchema,
  createOrUpdateRenewalRequestSchema,
  listApprovalRequestsQuerySchema,
  approveRequestSchema,
  rejectRequestSchema,
  requestChangesSchema,
};
