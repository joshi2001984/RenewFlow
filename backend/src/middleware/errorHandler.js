const AppError = require("../utils/AppError");
const { sendError } = require("../utils/apiResponse");
const env = require("../config/env");

function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let errors = Array.isArray(err.errors) ? err.errors : [];

  if (err.name === "ZodError") {
    statusCode = 400;
    message = "Validation failed";
    const issues = err.issues || err.errors || [];
    errors = issues.map((issue) => ({
      field: Array.isArray(issue.path) ? issue.path.join(".") : "",
      message: issue.message,
    }));
  } else if (err.name === "ValidationError" && err.errors) {
    statusCode = 400;
    message = "Validation failed";
    errors = Object.values(err.errors).map((e) => ({
      field: e.path || "",
      message: e.message,
    }));
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path || "identifier"}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    message = fields.length ? `Duplicate value for ${fields.join(", ")}` : "Duplicate record";
  } else if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Invalid or expired authentication token";
  } else if (err.name === "MulterError") {
    statusCode = 400;
    message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Uploaded PDF exceeds the 10 MB size limit"
        : err.message || "File upload error";
  }

  if (statusCode >= 500) {
    console.error("[Server Error]", {
      message: err.message,
      path: req.originalUrl,
      method: req.method,
      stack: env.nodeEnv === "development" ? err.stack : undefined,
    });
    if (env.nodeEnv !== "development" && !err.isOperational) {
      message = "Internal server error";
      errors = [];
    }
  }

  return sendError(res, { statusCode, message, errors });
}

module.exports = { notFoundHandler, errorHandler };
