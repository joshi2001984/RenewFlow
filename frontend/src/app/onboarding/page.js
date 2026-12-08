"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import {
  archiveDepartment,
  createDepartment,
  listDepartments,
  updateCurrentOrganization,
} from "@/lib/organizationApi";
import { useAuthSession } from "@/lib/useAuthSession";

const CURRENCIES = ["USD", "INR", "EUR", "GBP", "CAD", "AUD", "SGD"];
const TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Singapore",
];
const COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-500", "500+"];

function OnboardingWizard({ session }) {
  const router = useRouter();
  const isAdmin = session.role === "Admin";

  const [step, setStep] = useState(1);
  const [orgForm, setOrgForm] = useState({
    name: session.organization?.name || "",
    industry: session.organization?.industry || "",
    size: session.organization?.size || "11-50",
    currency: session.organization?.currency || "USD",
    timezone: session.organization?.timezone || "UTC",
  });
  const [departments, setDepartments] = useState([]);
  const [newDeptName, setNewDeptName] = useState("");
  const [loadingDepts, setLoadingDepts] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await listDepartments({ status: "active" });
        if (!cancelled) {
          setDepartments(res.data?.items || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load departments");
        }
      } finally {
        if (!cancelled) setLoadingDepts(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSaveCompanyStep() {
    setError("");
    if (isAdmin) {
      if (orgForm.name.trim().length < 2) {
        setError("Company name must be at least 2 characters.");
        return;
      }
      setSaving(true);
      try {
        await updateCurrentOrganization({
          name: orgForm.name.trim(),
          industry: orgForm.industry.trim(),
          size: orgForm.size,
          currency: orgForm.currency,
          timezone: orgForm.timezone,
        });
      } catch (err) {
        setError(err.message || "Failed to update workspace settings");
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }
    setStep(2);
  }

  async function handleAddDepartment(e) {
    e.preventDefault();
    setError("");
    const trimmed = newDeptName.trim();
    if (trimmed.length < 2) {
      setError("Department name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      const res = await createDepartment({ name: trimmed });
      setDepartments((prev) =>
        [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name))
      );
      setNewDeptName("");
    } catch (err) {
      setError(err.message || "Unable to add department");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveDepartment(id) {
    setError("");
    setSaving(true);
    try {
      await archiveDepartment(id);
      setDepartments((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err.message || "Unable to remove department");
    } finally {
      setSaving(false);
    }
  }

  async function handleComplete(skip = false) {
    setError("");
    if (isAdmin) {
      setSaving(true);
      try {
        await updateCurrentOrganization({ onboardingCompleted: true });
      } catch (err) {
        if (!skip) {
          setError(err.message || "Unable to finalize onboarding");
          setSaving(false);
          return;
        }
      } finally {
        setSaving(false);
      }
    }
    router.push(skip ? "/dashboard" : "/vendors");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Workspace Onboarding</h1>
          <p className="mt-1 text-sm text-slate-400">
            Configure your organization&apos;s defaults and departments in 2 quick steps.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleComplete(true)}
          disabled={saving}
          className="text-sm font-medium text-slate-400 hover:text-white"
        >
          Skip for now
        </button>
      </div>

      <div className="flex items-center gap-3 text-xs font-medium">
        <span
          className={`rounded-full px-3 py-1 ${
            step === 1
              ? "bg-indigo-500 text-white"
              : "bg-slate-800 text-slate-300"
          }`}
        >
          1. Company &amp; Regional
        </span>
        <span className="text-slate-600">/</span>
        <span
          className={`rounded-full px-3 py-1 ${
            step === 2
              ? "bg-indigo-500 text-white"
              : "bg-slate-800 text-slate-300"
          }`}
        >
          2. Departments
        </span>
      </div>

      {!isAdmin && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          Only Admins can modify workspace settings or departments. You can review settings or continue to Vendors.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {step === 1 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <div>
            <label htmlFor="org-name" className="block text-sm font-medium text-slate-200">
              Company name
            </label>
            <input
              id="org-name"
              type="text"
              disabled={!isAdmin}
              value={orgForm.name}
              onChange={(e) => setOrgForm((p) => ({ ...p, name: e.target.value }))}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white disabled:opacity-60 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-industry" className="block text-sm font-medium text-slate-200">
                Industry
              </label>
              <input
                id="org-industry"
                type="text"
                disabled={!isAdmin}
                value={orgForm.industry}
                onChange={(e) => setOrgForm((p) => ({ ...p, industry: e.target.value }))}
                placeholder="Software / Fintech / Retail"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white disabled:opacity-60 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="org-size" className="block text-sm font-medium text-slate-200">
                Company size
              </label>
              <select
                id="org-size"
                disabled={!isAdmin}
                value={orgForm.size}
                onChange={(e) => setOrgForm((p) => ({ ...p, size: e.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white disabled:opacity-60 focus:border-indigo-500 focus:outline-none"
              >
                {COMPANY_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s} employees
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-currency" className="block text-sm font-medium text-slate-200">
                Default currency
              </label>
              <select
                id="org-currency"
                disabled={!isAdmin}
                value={orgForm.currency}
                onChange={(e) => setOrgForm((p) => ({ ...p, currency: e.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white disabled:opacity-60 focus:border-indigo-500 focus:outline-none"
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="org-timezone" className="block text-sm font-medium text-slate-200">
                Workspace timezone
              </label>
              <select
                id="org-timezone"
                disabled={!isAdmin}
                value={orgForm.timezone}
                onChange={(e) => setOrgForm((p) => ({ ...p, timezone: e.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white disabled:opacity-60 focus:border-indigo-500 focus:outline-none"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={handleSaveCompanyStep}
              disabled={saving}
              className="rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Continue"}
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-white">Workspace Departments</h2>
            <p className="mt-1 text-sm text-slate-400">
              Add departments (e.g., Engineering, Marketing, Finance) to organize contract ownership and spend.
            </p>
          </div>

          {isAdmin && (
            <form onSubmit={handleAddDepartment} className="flex gap-3">
              <input
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="e.g., Engineering"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
              >
                Add
              </button>
            </form>
          )}

          {loadingDepts ? (
            <p className="text-sm text-slate-400">Loading departments...</p>
          ) : departments.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-800 px-4 py-6 text-center text-sm text-slate-400">
              No departments added yet. You can add them now or later.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60">
              {departments.map((dept) => (
                <li
                  key={dept.id}
                  className="flex items-center justify-between px-4 py-3 text-sm"
                >
                  <span className="font-medium text-white">{dept.name}</span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleArchiveDepartment(dept.id)}
                      disabled={saving}
                      className="text-xs font-medium text-rose-400 hover:text-rose-300 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={saving}
              className="rounded-lg border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              Back
            </button>
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard"
                className="text-sm font-medium text-slate-400 hover:text-white"
              >
                Dashboard
              </Link>
              <button
                type="button"
                onClick={() => handleComplete(false)}
                disabled={saving}
                className="rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
              >
                {saving ? "Finishing..." : "Finish & Add Vendors"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OnboardingPage() {
  const { session, loading, error, reload } = useAuthSession();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading onboarding...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
        <div className="max-w-md rounded-xl border border-rose-500/30 bg-slate-900 p-6 text-center">
          <p className="text-sm text-rose-300">{error}</p>
          <button
            type="button"
            onClick={reload}
            className="mt-4 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <AppShell session={session}>
      <OnboardingWizard key={session.organization.id} session={session} />
    </AppShell>
  );
}
