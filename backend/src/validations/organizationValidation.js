const { z } = require("zod");

const updateOrganizationSchema = z
  .object({
    name: z.string().trim().min(2, "Company name must be at least 2 characters").max(120).optional(),
    industry: z.string().trim().max(80).optional(),
    size: z.string().trim().max(40).optional(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code (e.g., USD, INR, EUR)")
      .optional(),
    timezone: z.string().trim().min(2).max(80).optional(),
    onboardingCompleted: z.boolean().optional(),
    settings: z
      .object({
        reminderDays: z
          .array(z.number().int().min(1).max(365))
          .min(1)
          .max(6)
          .optional(),
        urgentNoticeDays: z.number().int().min(1).max(90).optional(),
      })
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  updateOrganizationSchema,
};
