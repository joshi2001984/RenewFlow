const { z } = require("zod");
const { objectIdString } = require("./commonValidation");

const optionalNullableId = z
  .union([objectIdString, z.literal(""), z.null()])
  .optional()
  .transform((v) => {
    if (v === undefined) return undefined;
    return !v ? null : v;
  });

const createInvitationSchema = z.object({
  email: z.string().trim().email("Enter a valid work email"),
  role: z.enum(["Admin", "Finance", "Employee"]).default("Employee"),
  departmentId: optionalNullableId,
});

const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, "Invalid invitation token"),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100).optional(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128).optional(),
});

const updateMemberSchema = z
  .object({
    role: z.enum(["Admin", "Finance", "Employee"]).optional(),
    departmentId: optionalNullableId,
    status: z.enum(["active", "suspended"]).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  createInvitationSchema,
  acceptInvitationSchema,
  updateMemberSchema,
};
