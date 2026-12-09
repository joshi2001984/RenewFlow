import { apiRequest } from "./api";

export function listTeam() {
  return apiRequest("/members", {
    method: "GET",
    cache: "no-store",
  });
}

export function updateMember(id, payload) {
  return apiRequest(`/members/${id}`, {
    method: "PATCH",
    body: payload,
  });
}

export function createInvitation(payload) {
  return apiRequest("/invitations", {
    method: "POST",
    body: payload,
  });
}

export function resendInvitation(id) {
  return apiRequest(`/invitations/${id}/resend`, {
    method: "POST",
  });
}

export function revokeInvitation(id) {
  return apiRequest(`/invitations/${id}`, {
    method: "DELETE",
  });
}

export function previewInvitation(token) {
  return apiRequest(`/invitations/preview?token=${encodeURIComponent(token)}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function acceptInvitation(payload) {
  return apiRequest("/invitations/accept", {
    method: "POST",
    body: payload,
  });
}

export function listAuditLogs({ entityType = "", action = "", page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (entityType) params.set("entityType", entityType);
  if (action) params.set("action", action);
  return apiRequest(`/audit-logs?${params.toString()}`, {
    method: "GET",
    cache: "no-store",
  });
}
