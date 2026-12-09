const { z } = require("zod");

const listNotificationsQuerySchema = z.object({
  category: z
    .enum(["all", "renewals", "approvals", "contracts", "security"])
    .optional()
    .default("all"),
  unreadOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .optional()
    .transform((v) => v === true || v === "true"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

module.exports = {
  listNotificationsQuerySchema,
};
