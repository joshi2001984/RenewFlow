const { z } = require("zod");
const { objectIdString } = require("./commonValidation");

const switchOrganizationSchema = z.object({
  organizationId: objectIdString,
});

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100).optional(),
    jobTitle: z.string().trim().max(100).optional(),
    phone: z.string().trim().max(40).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: "Provide at least one field to update",
  });

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

module.exports = {
  switchOrganizationSchema,
  updateProfileSchema,
  changePasswordSchema,
};
