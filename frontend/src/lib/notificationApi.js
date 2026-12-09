import { apiRequest } from "./api";

export function listNotifications({
  category = "all",
  unreadOnly = false,
  page = 1,
  limit = 20,
} = {}) {
  const params = new URLSearchParams({
    category,
    unreadOnly: String(Boolean(unreadOnly)),
    page: String(page),
    limit: String(limit),
  });
  return apiRequest(`/notifications?${params.toString()}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function markNotificationRead(id) {
  return apiRequest(`/notifications/${id}/read`, {
    method: "PATCH",
  });
}

export function markAllNotificationsRead() {
  return apiRequest("/notifications/read-all", {
    method: "POST",
  });
}

export function deleteNotification(id) {
  return apiRequest(`/notifications/${id}`, {
    method: "DELETE",
  });
}

export function listReminderJobs() {
  return apiRequest("/reminders/jobs", {
    method: "GET",
    cache: "no-store",
  });
}

export function runReminderCycleNow() {
  return apiRequest("/reminders/run", {
    method: "POST",
  });
}
