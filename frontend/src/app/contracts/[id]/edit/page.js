"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import ContractForm from "@/components/features/ContractForm";
import { getContractById, getContractMeta } from "@/lib/contractApi";
import { useAuthSession } from "@/lib/useAuthSession";

export default function EditContractPage() {
  const params = useParams();
  const contractId = params?.id;
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [contract, setContract] = useState(null);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session || !contractId) return undefined;
    let cancelled = false;

    Promise.all([getContractById(contractId), getContractMeta()])
      .then(([detailRes, metaRes]) => {
        if (!cancelled) {
          setContract(detailRes.data.contract);
          setMeta(metaRes.data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Unable to load contract for editing");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session, contractId]);

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading...</p>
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
          <Link href={`/contracts/${contractId}`} className="hover:text-white">
            {contract?.title || "Detail"}
          </Link>
          <span>/</span>
          <span className="text-slate-200">Edit</span>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-white">Edit Contract</h1>
          <p className="mt-1 text-sm text-slate-400">
            Updates to key terms create a new version snapshot and recalculate deadlines and risk.
          </p>
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
            Loading contract...
          </div>
        ) : error || !contract ? (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error || "Contract not found"}
          </div>
        ) : (
          <ContractForm
            key={`${contract.id}-v${contract.version}`}
            session={session}
            meta={meta}
            initialContract={contract}
          />
        )}
      </div>
    </AppShell>
  );
}
