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

export function listReminderJobs(params = {}) {
  const qs = new URLSearchParams();
  if (params.status && params.status !== "all") qs.set("status", params.status);
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  return apiRequest(`/reminders/jobs${suffix}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function runReminderCycleNow() {
  return apiRequest("/reminders/run", {
    method: "POST",
  });
}
