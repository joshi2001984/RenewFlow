import { apiRequest } from "./api";

export function registerAccount(payload) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: payload,
  });
}

export function loginAccount(payload) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: payload,
  });
}

export function logoutAccount() {
  return apiRequest("/auth/logout", {
    method: "POST",
  });
}

export function fetchCurrentSession() {
  return apiRequest("/me", {
    method: "GET",
    cache: "no-store",
  });
}
