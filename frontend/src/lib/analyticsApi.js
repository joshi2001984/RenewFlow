import { apiRequest } from "./api";

export function getDashboardSummary() {
  return apiRequest("/analytics/summary", {
    method: "GET",
    cache: "no-store",
  });
}
