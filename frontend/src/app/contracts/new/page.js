"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import ContractForm from "@/components/features/ContractForm";
import { getContractMeta } from "@/lib/contractApi";
import { useAuthSession } from "@/lib/useAuthSession";

function NewContractInner() {
  const searchParams = useSearchParams();
  const preselectedVendorId = searchParams.get("vendorId") || "";
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;
    getContractMeta()
      .then((res) => {
        if (!cancelled) setMeta(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Unable to load form options");
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading contract form...</p>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
        <div className="max-w-md rounded-xl border border-rose-500/30 bg-slate-900 p-6 text-center">
          <p className="text-sm text-rose-300">{sessionError}</p>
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
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Link href="/contracts" className="hover:text-white">
            Contracts
          </Link>
          <span>/</span>
          <span className="text-slate-200">New Contract</span>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-white">Add New Contract</h1>
          <p className="mt-1 text-sm text-slate-400">
            Capture vendor terms, billing frequency, and renewal notice deadlines.
          </p>
        </div>

        {error ? (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        ) : !meta ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
            Loading vendors and departments...
          </div>
        ) : (
          <ContractForm
            session={session}
            meta={meta}
            preselectedVendorId={preselectedVendorId}
          />
        )}
      </div>
    </AppShell>
  );
}

export default function NewContractPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
          <p className="text-sm">Loading...</p>
        </div>
      }
    >
      <NewContractInner />
    </Suspense>
  );
}
