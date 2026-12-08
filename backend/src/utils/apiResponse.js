function sendSuccess(res, { statusCode = 200, data = null, message = "Success" } = {}) {
  return res.status(statusCode).json({
    success: true,
    data,
    message,
  });
}

function sendError(res, { statusCode = 500, message = "Internal server error", errors = [] } = {}) {
  return res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}

module.exports = { sendSuccess, sendError };
