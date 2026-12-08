const { z } = require("zod");

const optionalWebsiteSchema = z
  .string()
  .trim()
  .max(255)
  .refine(
    (val) => !val || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(val),
    "Website must start with http:// or https://"
  )
  .optional()
  .default("");

const optionalContactEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(
    (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
    "Enter a valid contact email"
  )
  .optional()
  .default("");

const contactSchema = z
  .object({
    name: z.string().trim().max(100).optional().default(""),
    email: optionalContactEmailSchema,
    phone: z.string().trim().max(40).optional().default(""),
  })
  .optional()
  .default({});

const listVendorsQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  category: z.string().trim().max(80).optional().default(""),
  status: z.enum(["active", "archived", "all"]).optional().default("active"),
  sortBy: z
    .enum(["name", "category", "status", "createdAt", "updatedAt"])
    .optional()
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

const createVendorSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Vendor name must be at least 2 characters")
    .max(120, "Vendor name must be at most 120 characters"),
  website: optionalWebsiteSchema,
  category: z
    .string()
    .trim()
    .min(2, "Category must be at least 2 characters")
    .max(80, "Category must be at most 80 characters"),
  contact: contactSchema,
  notes: z.string().trim().max(500).optional().default(""),
});

const updateVendorSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Vendor name must be at least 2 characters")
      .max(120, "Vendor name must be at most 120 characters")
      .optional(),
    website: z
      .string()
      .trim()
      .max(255)
      .refine(
        (val) => !val || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(val),
        "Website must start with http:// or https://"
      )
      .optional(),
    category: z
      .string()
      .trim()
      .min(2, "Category must be at least 2 characters")
      .max(80, "Category must be at most 80 characters")
      .optional(),
    contact: z
      .object({
        name: z.string().trim().max(100).optional(),
        email: z
          .string()
          .trim()
          .toLowerCase()
          .refine(
            (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
            "Enter a valid contact email"
          )
          .optional(),
        phone: z.string().trim().max(40).optional(),
      })
      .optional(),
    notes: z.string().trim().max(500).optional(),
    status: z.enum(["active", "archived"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  listVendorsQuerySchema,
  createVendorSchema,
  updateVendorSchema,
};
