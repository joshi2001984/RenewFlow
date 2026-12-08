const { z } = require("zod");
const { objectIdString } = require("./commonValidation");

const BILLING_FREQUENCIES = ["monthly", "quarterly", "yearly", "one_time"];
const CONTRACT_STATUSES = [
  "draft",
  "active",
  "pending_renewal",
  "cancelled",
  "archived",
];

const optionalNullableId = z
  .union([objectIdString, z.literal(""), z.null()])
  .optional()
  .transform((v) => {
    if (v === undefined) return undefined;
    return !v ? null : v;
  });

const dateInput = z
  .union([z.string().trim().min(1), z.date()])
  .refine((val) => !Number.isNaN(new Date(val).getTime()), "Invalid date value")
  .transform((val) => new Date(val));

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

const listContractsQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(""),
  status: z
    .enum(["all", ...CONTRACT_STATUSES])
    .optional()
    .default("all"),
  category: z.string().trim().max(80).optional().default(""),
  vendorId: z.string().trim().optional().default(""),
  departmentId: z.string().trim().optional().default(""),
  ownerId: z.string().trim().optional().default(""),
  riskLevel: z.enum(["", "all", "low", "medium", "high"]).optional().default(""),
  renewalWindowDays: z
    .union([z.coerce.number().int().min(1).max(365), z.literal("")])
    .optional()
    .default(""),
  sortBy: z
    .enum([
      "title",
      "amount",
      "annualizedAmount",
      "renewalDate",
      "cancellationDeadline",
      "riskScore",
      "status",
      "createdAt",
    ])
    .optional()
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

const createContractSchema = z
  .object({
    title: z.string().trim().min(2, "Title must be at least 2 characters").max(160),
    vendorId: objectIdString,
    departmentId: optionalNullableId,
    ownerId: optionalNullableId,
    category: z.string().trim().min(2, "Category is required").max(80),
    description: z.string().trim().max(1000).optional().default(""),
    amount: z.coerce
      .number()
      .int("Amount must be an integer in minor units (e.g., cents/paise)")
      .min(0, "Amount cannot be negative"),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code")
      .optional(),
    billingFrequency: z.enum(BILLING_FREQUENCIES).default("yearly"),
    paymentTerms: z.string().trim().max(60).optional().default("Net 30"),
    startDate: dateInput,
    endDate: optionalNullableDate,
    renewalDate: optionalNullableDate,
    noticeDays: z.coerce.number().int().min(0).max(365).optional().default(30),
    autoRenew: z.boolean().optional().default(true),
    reminderDays: z
      .array(z.number().int().min(1).max(365))
      .min(1)
      .max(6)
      .optional()
      .default([90, 60, 30]),
    status: z.enum(["draft", "active"]).optional().default("active"),
  })
  .superRefine((data, ctx) => {
    if (data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date cannot be earlier than start date",
      });
    }
    if (
      data.status !== "draft" &&
      data.billingFrequency !== "one_time" &&
      !data.renewalDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["renewalDate"],
        message: "Renewal date is required for recurring active contracts",
      });
    }
  });

const updateContractSchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    vendorId: objectIdString.optional(),
    departmentId: optionalNullableId,
    ownerId: optionalNullableId,
    category: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(1000).optional(),
    amount: z.coerce
      .number()
      .int("Amount must be an integer in minor units")
      .min(0)
      .optional(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/)
      .optional(),
    billingFrequency: z.enum(BILLING_FREQUENCIES).optional(),
    paymentTerms: z.string().trim().max(60).optional(),
    startDate: dateInput.optional(),
    endDate: optionalNullableDate,
    renewalDate: optionalNullableDate,
    noticeDays: z.coerce.number().int().min(0).max(365).optional(),
    autoRenew: z.boolean().optional(),
    reminderDays: z.array(z.number().int().min(1).max(365)).min(1).max(6).optional(),
    status: z.enum(["draft", "active", "pending_renewal", "cancelled", "archived"]).optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((data) => Object.keys(data).some((k) => k !== "reason"), {
    message: "Provide at least one field to update",
  });

const bulkContractsSchema = z.object({
  ids: z.array(objectIdString).min(1).max(50),
  action: z.enum(["assign_owner", "change_department", "archive"]),
  ownerId: optionalNullableId,
  departmentId: optionalNullableId,
});

const importContractsSchema = z.object({
  preview: z.boolean().optional().default(true),
  rows: z.array(z.record(z.string(), z.any())).min(1).max(200),
});

const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty").max(2000),
});

module.exports = {
  listContractsQuerySchema,
  createContractSchema,
  updateContractSchema,
  bulkContractsSchema,
  importContractsSchema,
  createCommentSchema,
};
