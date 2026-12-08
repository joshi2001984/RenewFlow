const express = require("express");
const mongoose = require("mongoose");
const { sendSuccess } = require("../../utils/apiResponse");

const router = express.Router();

const DB_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

router.get("/", (req, res) => {
  const dbState = DB_STATES[mongoose.connection.readyState] || "unknown";

  return sendSuccess(res, {
    data: {
      status: "ok",
      service: "renewflow-api",
      database: dbState,
      timestamp: new Date().toISOString(),
    },
    message: "RenewFlow API is healthy",
  });
});

module.exports = router;
