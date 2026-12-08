const dotenv = require("dotenv");

dotenv.config();

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  mongodbUri: process.env.MONGODB_URI || "",
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  jwtSecret: process.env.JWT_SECRET || "",
  storageProvider: process.env.STORAGE_PROVIDER || "local",
  emailProviderApiKey: process.env.EMAIL_PROVIDER_API_KEY || "",
};

module.exports = env;
