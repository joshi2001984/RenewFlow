const { z } = require("zod");

const objectIdString = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid identifier format");

const idParamSchema = z.object({
  id: objectIdString,
});

module.exports = {
  objectIdString,
  idParamSchema,
};
