"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PasswordInput from "@/components/ui/PasswordInput";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { registerAccount } from "@/lib/authApi";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    company: "",
    password: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    const clientErrors = {};
    if (form.name.trim().length < 2) clientErrors.name = "Name must be at least 2 characters";
    if (!form.email.trim()) clientErrors.email = "Work email is required";
    if (form.company.trim().length < 2) {
      clientErrors.company = "Company name must be at least 2 characters";
    }
    if (form.password.length < 8) {
      clientErrors.password = "Password must be at least 8 characters";
    }
    if (form.password !== form.confirmPassword) {
      clientErrors.confirmPassword = "Passwords do not match";
    }

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    setPendingVerificationEmail("");
    try {
      const res = await registerAccount(form);
      const targetEmail = res?.data?.email || form.email.trim();
      const expiresAt =
        res?.data?.expiresAt || new Date(Date.now() + 10 * 60 * 1000).toISOString();
      router.push(
        `/verify-email?email=${encodeURIComponent(targetEmail)}&expiresAt=${encodeURIComponent(
          expiresAt
        )}`
      );
    } catch (err) {
      const nextFieldErrors = {};
      let needsVerify = false;
      if (Array.isArray(err.errors)) {
        for (const item of err.errors) {
          if (item.field) nextFieldErrors[item.field] = item.message;
          if (item.code === "EMAIL_NOT_VERIFIED") needsVerify = true;
        }
      }
      if (needsVerify) {
        setPendingVerificationEmail(form.email.trim());
      }
      setFieldErrors(nextFieldErrors);
      setFormError(err.message || "Unable to create account");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4 py-12">
      <div className="fixed top-4 right-4 z-30">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-xl">
        <div className="mb-6">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-400">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-indigo-500 text-xs font-bold text-white">
              RF
            </span>
            RenewFlow
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-white">Create your workspace</h1>
          <p className="mt-1 text-sm text-slate-400">
            Set up your company account to start tracking vendor contracts.
          </p>
        </div>

        {formError && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <p>{formError}</p>
            {pendingVerificationEmail && (
              <Link
                href={`/verify-email?email=${encodeURIComponent(pendingVerificationEmail)}`}
                className="mt-2 inline-block font-semibold text-indigo-300 underline hover:text-indigo-200"
              >
                Verify this email now &rarr;
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-slate-200">
              Full name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Maya Patel"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.name}</p>
            )}
          </div>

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
            <label htmlFor="company" className="block text-sm font-medium text-slate-200">
              Company / workspace name
            </label>
            <input
              id="company"
              name="company"
              type="text"
              autoComplete="organization"
              value={form.company}
              onChange={handleChange}
              placeholder="Acme Corp"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            {fieldErrors.company && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.company}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-200">
              Password
            </label>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="new-password"
              value={form.password}
              onChange={handleChange}
              placeholder="At least 8 characters"
            />
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.password}</p>
            )}
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-200">
              Confirm password
            </label>
            <PasswordInput
              id="confirmPassword"
              name="confirmPassword"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={handleChange}
              placeholder="Re-enter password"
            />
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.confirmPassword}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60 transition"
          >
            {submitting ? "Creating workspace..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-indigo-400 hover:text-indigo-300">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
