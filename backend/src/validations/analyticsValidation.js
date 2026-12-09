const { z } = require("zod");

const analyticsFilterQuerySchema = z.object({
  startDate: z.string().trim().optional().default(""),
  endDate: z.string().trim().optional().default(""),
  departmentId: z.string().trim().optional().default(""),
  vendorId: z.string().trim().optional().default(""),
  category: z.string().trim().max(80).optional().default(""),
});

const auditLogsQuerySchema = z.object({
  entityType: z
    .enum([
      "",
      "all",
      "contract",
      "document",
      "comment",
      "vendor",
      "department",
      "organization",
      "membership",
      "invitation",
    ])
    .optional()
    .default(""),
  action: z.string().trim().max(80).optional().default(""),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

module.exports = {
  analyticsFilterQuerySchema,
  auditLogsQuerySchema,
};
