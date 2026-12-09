import { ApiError, apiRequest } from "./api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";

function buildAnalyticsQs(query = {}) {
  const params = new URLSearchParams();
  for (const key of ["startDate", "endDate", "departmentId", "vendorId", "category"]) {
    if (query[key]) params.set(key, query[key]);
  }
  return params.toString();
}

export function getDashboardSummary() {
  return apiRequest("/analytics/summary", {
    method: "GET",
    cache: "no-store",
  });
}

export function getSpendAnalytics(query = {}) {
  return apiRequest(`/analytics/spend?${buildAnalyticsQs(query)}`, {
    method: "GET",
    cache: "no-store",
  });
}

export function getRenewalAnalytics(query = {}) {
  return apiRequest(`/analytics/renewals?${buildAnalyticsQs(query)}`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function downloadAnalyticsCsv(query = {}) {
  const qs = buildAnalyticsQs(query);
  const res = await fetch(`${API_BASE_URL}/analytics/export?${qs}`, {
    method: "GET",
    credentials: "include",
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new ApiError(
      payload?.message || "Failed to export analytics CSV",
      res.status,
      payload?.errors || []
    );
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "renewflow-analytics.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
