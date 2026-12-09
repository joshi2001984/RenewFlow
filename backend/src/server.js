const mongoose = require("mongoose");
const app = require("./app");
const env = require("./config/env");
const { connectDB } = require("./config/db");
const { startReminderWorker, stopReminderWorker } = require("./jobs/reminderWorker");

let server;

async function startServer() {
  try {
    await connectDB();
    server = app.listen(env.port, () => {
      console.log(`RenewFlow server running on http://localhost:${env.port} (${env.nodeEnv})`);
      startReminderWorker();
    });
  } catch (error) {
    console.error("Failed to start RenewFlow server:", error.message);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  stopReminderWorker();
  if (server) {
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
