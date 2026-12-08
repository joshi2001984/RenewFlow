import { apiRequest } from "./api";

export function registerAccount(payload) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: payload,
  });
}

export function verifyRegistrationEmail(payload) {
  return apiRequest("/auth/verify-email", {
    method: "POST",
    body: payload,
  });
}

export function resendVerificationOtp(payload) {
  return apiRequest("/auth/resend-verification-otp", {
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

export function requestPasswordReset(payload) {
  return apiRequest("/auth/forgot-password", {
    method: "POST",
    body: payload,
  });
}

export function resetPasswordWithOtp(payload) {
  return apiRequest("/auth/reset-password", {
    method: "POST",
    body: payload,
  });
}
