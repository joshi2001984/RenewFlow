import { apiRequest } from "./api";

export function getCurrentOrganization() {
  return apiRequest("/organizations/current", {
    method: "GET",
    cache: "no-store",
  });
}

export function updateCurrentOrganization(payload) {
  return apiRequest("/organizations/current", {
    method: "PATCH",
    body: payload,
  });
}

export function testWorkspaceWebhook({ channel, webhookUrl }) {
  return apiRequest("/organizations/current/test-webhook", {
    method: "POST",
    body: { channel, webhookUrl },
  });
}

export function listDepartments({ status = "active", search = "" } = {}) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (search) params.set("search", search);
  return apiRequest(`/departments?${params.toString()}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function createDepartment(payload) {
  return apiRequest("/departments", {
    method: "POST",
    body: payload,
  });
}

export function updateDepartment(id, payload) {
  return apiRequest(`/departments/${id}`, {
    method: "PATCH",
    body: payload,
  });
}

export function archiveDepartment(id) {
  return apiRequest(`/departments/${id}`, {
    method: "DELETE",
  });
}
