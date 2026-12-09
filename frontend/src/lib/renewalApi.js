import { apiRequest } from "./api";

export function listRenewals(query = {}) {
  const params = new URLSearchParams();
  for (const key of ["search", "riskLevel", "windowDays", "decisionStatus"]) {
    if (query[key]) params.set(key, query[key]);
  }
  return apiRequest(`/renewals?${params.toString()}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function submitContractRenewalRequest(contractId, payload) {
  return apiRequest(`/contracts/${contractId}/renewal-requests`, {
    method: "POST",
    body: payload,
  });
}

export function listApprovalRequests({ status = "pending", page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });
  return apiRequest(`/renewal-requests?${params.toString()}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function getRenewalRequest(id) {
  return apiRequest(`/renewal-requests/${id}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function resubmitRenewalRequest(id, payload) {
  return apiRequest(`/renewal-requests/${id}/resubmit`, {
    method: "PATCH",
    body: payload,
  });
}

export function approveRenewalRequest(id, comment = "") {
  return apiRequest(`/renewal-requests/${id}/approve`, {
    method: "POST",
    body: { comment },
  });
}

export function rejectRenewalRequest(id, reason) {
  return apiRequest(`/renewal-requests/${id}/reject`, {
    method: "POST",
    body: { reason },
  });
}

export function requestChangesOnRenewal(id, comment) {
  return apiRequest(`/renewal-requests/${id}/request-changes`, {
    method: "POST",
    body: { comment },
  });
}

export function completeRenewalRequest(id) {
  return apiRequest(`/renewal-requests/${id}/complete`, {
    method: "POST",
  });
}
