"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthPageShell from "@/components/layout/AuthPageShell";
import { requestPasswordReset } from "@/lib/authApi";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your work email.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestPasswordReset({ email: trimmedEmail });
      const expiresAt =
        res?.data?.expiresAt || new Date(Date.now() + 10 * 60 * 1000).toISOString();
      router.push(
        `/reset-password?email=${encodeURIComponent(trimmedEmail)}&expiresAt=${encodeURIComponent(
          expiresAt
        )}`
      );
    } catch (err) {
      setError(err.message || "Unable to send reset OTP");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageShell>
      <div className="rf-card w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/95 p-8 shadow-2xl backdrop-blur-md">
        <div className="mb-6">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-400">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500 text-xs font-bold text-white shadow-sm">
              RF
            </span>
            RenewFlow
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-white">Forgot your password?</h1>
          <p className="mt-1 text-sm text-slate-400">
            Enter your work email and we&apos;ll send a 6-digit OTP to reset your password.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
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
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maya@company.com"
              className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="rf-btn-primary w-full rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60 transition"
          >
            {submitting ? "Sending OTP..." : "Send Reset OTP"}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between text-sm text-slate-400">
          <Link href="/login" className="font-medium text-indigo-400 hover:text-indigo-300">
            Back to login
          </Link>
          <Link href="/reset-password" className="hover:text-slate-200">
            Already have an OTP?
          </Link>
        </div>
      </div>
    </AuthPageShell>
  );
}
