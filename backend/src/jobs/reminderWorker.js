const env = require("../config/env");
const reminderService = require("../services/reminderService");

const DEFAULT_INTERVAL_MS = (env.reminderIntervalMinutes || 5) * 60 * 1000;

let timerHandle = null;
let running = false;

async function tick() {
  if (running) return;
  running = true;
  try {
    const result = await reminderService.runReminderCycle();
    if (result.scheduledCount > 0 || result.sentCount > 0 || result.failedCount > 0) {
      console.log(
        `[ReminderWorker] scheduled=${result.scheduledCount} sent=${result.sentCount} failed=${result.failedCount}`
      );
    }
  } catch (err) {
    console.error("[ReminderWorker Error]", err.message);
  } finally {
    running = false;
  }
}

function startReminderWorker(intervalMs = DEFAULT_INTERVAL_MS) {
  if (process.env.DISABLE_REMINDER_WORKER === "true" || timerHandle) {
    return;
  }
  const minutes = Math.round(intervalMs / 60000);
  console.log(
    `[ReminderWorker] Automatic reminder check active every ${minutes} minute(s)`
  );
  const initialDelay = setTimeout(() => {
    tick();
  }, 5000);
  if (initialDelay.unref) initialDelay.unref();

  timerHandle = setInterval(tick, intervalMs);
  if (timerHandle.unref) timerHandle.unref();
}

function stopReminderWorker() {
  if (timerHandle) {
    clearInterval(timerHandle);
    timerHandle = null;
  }
}

module.exports = {
  startReminderWorker,
  stopReminderWorker,
};
