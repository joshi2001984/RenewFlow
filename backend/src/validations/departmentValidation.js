const { z } = require("zod");

const listDepartmentsQuerySchema = z.object({
  status: z.enum(["active", "archived", "all"]).optional().default("active"),
  search: z.string().trim().max(80).optional().default(""),
});

const createDepartmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Department name must be at least 2 characters")
    .max(80, "Department name must be at most 80 characters"),
});

const updateDepartmentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Department name must be at least 2 characters")
      .max(80, "Department name must be at most 80 characters")
      .optional(),
    status: z.enum(["active", "archived"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  listDepartmentsQuerySchema,
  createDepartmentSchema,
  updateDepartmentSchema,
};
