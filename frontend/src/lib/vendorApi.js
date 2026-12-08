import { ApiError, apiRequest } from "./api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";

function buildVendorQueryString({
  search = "",
  category = "",
  status = "active",
  sortBy = "createdAt",
  sortOrder = "desc",
  page = 1,
  limit = 10,
} = {}) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (category) params.set("category", category);
  if (status) params.set("status", status);
  if (sortBy) params.set("sortBy", sortBy);
  if (sortOrder) params.set("sortOrder", sortOrder);
  if (page) params.set("page", String(page));
  if (limit) params.set("limit", String(limit));
  return params.toString();
}

export function listVendors(query = {}) {
  const qs = buildVendorQueryString(query);
  return apiRequest(`/vendors?${qs}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function getVendorById(id) {
  return apiRequest(`/vendors/${id}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function createVendor(payload) {
  return apiRequest("/vendors", {
    method: "POST",
    body: payload,
  });
}

export function updateVendor(id, payload) {
  return apiRequest(`/vendors/${id}`, {
    method: "PATCH",
    body: payload,
  });
}

export function archiveVendor(id) {
  return apiRequest(`/vendors/${id}/archive`, {
    method: "PATCH",
  });
}

export async function downloadVendorsCsv(query = {}) {
  const qs = buildVendorQueryString(query);
  const res = await fetch(`${API_BASE_URL}/vendors/export?${qs}`, {
    method: "GET",
    credentials: "include",
  });

  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new ApiError(
      payload?.message || "Failed to export vendors CSV",
      res.status,
      payload?.errors || []
    );
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "renewflow-vendors.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
