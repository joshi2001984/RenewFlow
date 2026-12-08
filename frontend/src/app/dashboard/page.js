"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import { fetchCurrentSession } from "@/lib/authApi";

export default function DashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetchCurrentSession();
        if (!cancelled) {
          setSession(response.data);
          setError("");
          setLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401 || err.status === 403) {
          router.replace("/login");
          return;
        }
        setError(err.message || "Failed to load workspace session");
        setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey, router]);

  function handleRetry() {
    setError("");
    setLoading(true);
    setReloadKey((k) => k + 1);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading your workspace...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
        <div className="max-w-md rounded-xl border border-rose-500/30 bg-slate-900 p-6 text-center">
          <h1 className="text-lg font-semibold text-white">Unable to reach RenewFlow API</h1>
          <p className="mt-2 text-sm text-rose-300">{error}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-4 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Welcome, {session.user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Your workspace is active and isolated by organization membership.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Organization
            </p>
            <p className="mt-2 text-lg font-semibold text-white">
              {session.organization.name}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Your Role
            </p>
            <p className="mt-2 text-lg font-semibold text-indigo-300">{session.role}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Currency
            </p>
            <p className="mt-2 text-lg font-semibold text-white">
              {session.organization.currency}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Timezone
            </p>
            <p className="mt-2 text-lg font-semibold text-white">
              {session.organization.timezone}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <h2 className="text-base font-semibold text-white">Next vertical slice ready</h2>
          <p className="mt-2 text-sm text-slate-400">
            Authentication, HTTP-only cookie sessions, and organization isolation are live.
            Next up: Departments and Vendor CRUD (`/vendors`), followed by Contracts and
            Renewal Date calculations.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
