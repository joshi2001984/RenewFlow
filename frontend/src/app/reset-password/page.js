"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import OtpCountdownBanner from "@/components/shared/OtpCountdownBanner";
import PasswordInput from "@/components/ui/PasswordInput";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { requestPasswordReset, resetPasswordWithOtp } from "@/lib/authApi";
import { useOtpCountdown } from "@/lib/useOtpCountdown";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";
  const expiresAtParam = searchParams.get("expiresAt") || "";

  const [form, setForm] = useState({
    email: initialEmail,
    otp: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [infoMessage, setInfoMessage] = useState(
    initialEmail
      ? "If that email is registered, a 6-digit OTP has been sent (valid for 10 minutes)."
      : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const countdown = useOtpCountdown(expiresAtParam);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
  }

  async function handleResendOtp() {
    setFormError("");
    setInfoMessage("");
    if (!form.email.trim()) {
      setFieldErrors((prev) => ({ ...prev, email: "Enter your work email first" }));
      return;
    }

    setResending(true);
    try {
      const res = await requestPasswordReset({ email: form.email.trim() });
      countdown.resetDeadline(res?.data?.expiresAt);
      setInfoMessage(
        res.message || "A new 6-digit OTP has been sent if the account exists."
      );
    } catch (err) {
      setFormError(err.message || "Unable to resend OTP");
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    setInfoMessage("");

    if (countdown.isExpired) {
      setFormError("Your OTP has expired. Click Resend OTP to get a new 6-digit code.");
      return;
    }

    const errors = {};
    if (!form.email.trim()) errors.email = "Work email is required";
    if (!/^\d{6}$/.test(form.otp.trim())) errors.otp = "Enter the 6-digit numeric OTP";
    if (form.newPassword.length < 8) {
      errors.newPassword = "Password must be at least 8 characters";
    }
    if (form.newPassword !== form.confirmPassword) {
      errors.confirmPassword = "Passwords do not match";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordWithOtp({
        email: form.email.trim(),
        otp: form.otp.trim(),
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword,
      });
      router.push("/login?reset=1");
    } catch (err) {
      const nextFieldErrors = {};
      if (Array.isArray(err.errors)) {
        for (const item of err.errors) {
          if (item.field) nextFieldErrors[item.field] = item.message;
        }
      }
      setFieldErrors(nextFieldErrors);
      setFormError(err.message || "Unable to reset password");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-xl">
      <div className="mb-6">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-400">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-indigo-500 text-xs font-bold text-white">
            RF
          </span>
          RenewFlow
        </Link>
        <h1 className="mt-4 text-2xl font-bold text-white">Reset your password</h1>
        <p className="mt-1 text-sm text-slate-400">
          Enter the 6-digit OTP sent to your email and choose a new password.
        </p>
      </div>

      {infoMessage && (
        <div className="mb-4 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-200">
          {infoMessage}
        </div>
      )}

      <OtpCountdownBanner {...countdown} />

      {formError && (
        <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-slate-200">
            Work email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            placeholder="maya@company.com"
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-rose-400">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="otp" className="block text-sm font-medium text-slate-200">
              6-digit OTP
            </label>
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resending}
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300 disabled:opacity-50"
            >
              {resending ? "Resending..." : "Resend OTP"}
            </button>
          </div>
          <input
            id="otp"
            name="otp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={form.otp}
            onChange={handleChange}
            placeholder="123456"
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm tracking-widest text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          {fieldErrors.otp && (
            <p className="mt-1 text-xs text-rose-400">{fieldErrors.otp}</p>
          )}
        </div>

        <div>
          <label htmlFor="newPassword" className="block text-sm font-medium text-slate-200">
            New password
          </label>
          <PasswordInput
            id="newPassword"
            name="newPassword"
            autoComplete="new-password"
            value={form.newPassword}
            onChange={handleChange}
            placeholder="At least 8 characters"
          />
          {fieldErrors.newPassword && (
            <p className="mt-1 text-xs text-rose-400">{fieldErrors.newPassword}</p>
          )}
        </div>

        <div>
          <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-200">
            Confirm new password
          </label>
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={handleChange}
            placeholder="Re-enter new password"
          />
          {fieldErrors.confirmPassword && (
            <p className="mt-1 text-xs text-rose-400">{fieldErrors.confirmPassword}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || countdown.isExpired}
          className="mt-2 w-full rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60 transition"
        >
          {submitting ? "Resetting password..." : "Reset Password"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-400">
        Remembered your password?{" "}
        <Link href="/login" className="font-medium text-indigo-400 hover:text-indigo-300">
          Back to login
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="relative min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4 py-12">
      <div className="fixed top-4 right-4 z-30">
        <ThemeToggle />
      </div>
      <Suspense fallback={<div className="text-sm text-slate-400">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
