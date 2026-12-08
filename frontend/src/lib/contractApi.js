import { ApiError, apiRequest } from "./api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";

function buildContractQueryString(query = {}) {
  const params = new URLSearchParams();
  const keys = [
    "search",
    "status",
    "category",
    "vendorId",
    "departmentId",
    "ownerId",
    "riskLevel",
    "renewalWindowDays",
    "sortBy",
    "sortOrder",
    "page",
    "limit",
  ];
  for (const key of keys) {
    const val = query[key];
    if (val !== undefined && val !== null && val !== "") {
      params.set(key, String(val));
    }
  }
  return params.toString();
}

export function getContractMeta() {
  return apiRequest("/contracts/meta", {
    method: "GET",
    cache: "no-store",
  });
}

export function listContracts(query = {}) {
  const qs = buildContractQueryString(query);
  return apiRequest(`/contracts?${qs}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function getContractById(id) {
  return apiRequest(`/contracts/${id}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function createContract(payload) {
  return apiRequest("/contracts", {
    method: "POST",
    body: payload,
  });
}

export function updateContract(id, payload) {
  return apiRequest(`/contracts/${id}`, {
    method: "PATCH",
    body: payload,
  });
}

export function duplicateContract(id) {
  return apiRequest(`/contracts/${id}/duplicate`, {
    method: "POST",
  });
}

export function archiveContract(id) {
  return apiRequest(`/contracts/${id}/archive`, {
    method: "PATCH",
  });
}

export function deleteDraftContract(id) {
  return apiRequest(`/contracts/${id}`, {
    method: "DELETE",
  });
}

export function bulkActionContracts(payload) {
  return apiRequest("/contracts/bulk", {
    method: "PATCH",
    body: payload,
  });
}

export function getContractHistory(id) {
  return apiRequest(`/contracts/${id}/history`, {
    method: "GET",
    cache: "no-store",
  });
}

export function importContractsCsv(payload) {
  return apiRequest("/contracts/import", {
    method: "POST",
    body: payload,
  });
}

export async function downloadContractsCsv(query = {}) {
  const qs = buildContractQueryString(query);
  const res = await fetch(`${API_BASE_URL}/contracts/export?${qs}`, {
    method: "GET",
    credentials: "include",
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new ApiError(
      payload?.message || "Failed to export contracts CSV",
      res.status,
      payload?.errors || []
    );
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "renewflow-contracts.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function uploadContractDocument(contractId, file) {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest(`/contracts/${contractId}/documents`, {
    method: "POST",
    body: formData,
  });
}

export function getDocumentDownloadUrl(docId, download = false) {
  return `${API_BASE_URL}/documents/${docId}/download${download ? "?download=1" : ""}`;
}

export function deleteContractDocument(docId) {
  return apiRequest(`/documents/${docId}`, {
    method: "DELETE",
  });
}

export function listContractComments(contractId) {
  return apiRequest(`/contracts/${contractId}/comments`, {
    method: "GET",
    cache: "no-store",
  });
}

export function postContractComment(contractId, body) {
  return apiRequest(`/contracts/${contractId}/comments`, {
    method: "POST",
    body: { body },
  });
}
