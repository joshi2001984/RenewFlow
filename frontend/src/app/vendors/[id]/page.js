"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import VendorFormModal from "@/components/features/VendorFormModal";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { useAuthSession } from "@/lib/useAuthSession";
import { archiveVendor, getVendorById, updateVendor } from "@/lib/vendorApi";
import {
  formatDate,
  formatMoney,
  formatRiskLabel,
  formatStatusLabel,
  riskBadgeClasses,
  statusBadgeClasses,
} from "@/lib/formatters";

export default function VendorDetailPage() {
  const params = useParams();
  const vendorId = params?.id;
  const { session, loading: sessionLoading, error: sessionError, reload } = useAuthSession();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);

  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!session || !vendorId) return undefined;
    let cancelled = false;

    async function load() {
      try {
        const res = await getVendorById(vendorId);
        if (!cancelled) {
          setDetail(res.data);
          setError("");
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load vendor");
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [session, vendorId, refreshToken]);

  async function handleToggleArchive() {
    if (!detail?.vendor) return;
    setActionLoading(true);
    try {
      if (detail.vendor.status === "archived") {
        await updateVendor(detail.vendor.id, { status: "active" });
      } else {
        await archiveVendor(detail.vendor.id);
      }
      setArchiveOpen(false);
      setRefreshToken((t) => t + 1);
    } catch (err) {
      setError(err.message || "Unable to update vendor");
    } finally {
      setActionLoading(false);
    }
  }

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading vendor profile...</p>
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

  const canManage = session.role === "Admin" || session.role === "Finance";
  const vendor = detail?.vendor;
  const summary = detail?.summary;

  return (
    <AppShell session={session}>
      <div className="w-full space-y-6">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Link href="/vendors" className="hover:text-white">
            Vendors
          </Link>
          <span>/</span>
          <span className="text-slate-200">{vendor?.name || "Vendor Details"}</span>
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400">
            Loading vendor profile...
          </div>
        ) : error || !vendor ? (
          <div className="rounded-xl border border-rose-500/30 bg-slate-900 p-6">
            <p className="text-sm text-rose-300">{error || "Vendor not found"}</p>
            <Link
              href="/vendors"
              className="mt-4 inline-block text-sm font-medium text-indigo-400 hover:text-indigo-300"
            >
              &larr; Back to Vendors
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6">
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold text-white">{vendor.name}</h1>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      vendor.status === "active"
                        ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : "border border-slate-700 bg-slate-800 text-slate-400"
                    }`}
                  >
                    {formatStatusLabel(vendor.status)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-400">{vendor.category}</p>
                {vendor.website && (
                  <a
                    href={vendor.website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-sm text-indigo-400 hover:text-indigo-300"
                  >
                    {vendor.website} ↗
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={`/contracts/new?vendorId=${vendor.id}`}
                  className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
                >
                  + Add Contract
                </Link>
                {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditOpen(true)}
                      className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-950 px-4 py-2 text-sm font-medium text-slate-200 hover:border-slate-500"
                    >
                      Edit Vendor
                    </button>
                    <button
                      type="button"
                      onClick={() => setArchiveOpen(true)}
                      className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-200 hover:bg-rose-500/20"
                    >
                      {vendor.status === "archived" ? "Restore Vendor" : "Archive Vendor"}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Related Contracts
                </p>
                <p className="mt-2 text-2xl font-bold text-white">
                  {summary?.contractCount ?? 0}
                </p>
              </div>
              <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Annualized Spend
                </p>
                <p className="mt-2 text-2xl font-bold text-white">
                  {formatMoney(
                    summary?.annualizedSpend ?? 0,
                    session.organization.currency
                  )}
                </p>
              </div>
              <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Upcoming Renewals
                </p>
                <p className="mt-2 text-2xl font-bold text-white">
                  {summary?.upcomingRenewalsCount ?? 0}
                </p>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
                <h2 className="text-base font-semibold text-white">Primary Contact</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-400">Name</dt>
                    <dd className="text-slate-200">{vendor.contact?.name || "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-400">Email</dt>
                    <dd className="text-slate-200">{vendor.contact?.email || "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-400">Phone</dt>
                    <dd className="text-slate-200">{vendor.contact?.phone || "—"}</dd>
                  </div>
                </dl>
              </div>

              <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">Notes &amp; Related Contracts</h2>
                  <Link
                    href={`/contracts?vendorId=${vendor.id}`}
                    className="text-xs font-medium text-indigo-400 hover:underline"
                  >
                    View all
                  </Link>
                </div>
                <p className="mt-3 text-sm text-slate-300 whitespace-pre-line">
                  {vendor.notes || "No internal notes added for this vendor yet."}
                </p>
                {detail?.contracts?.length > 0 ? (
                  <ul className="mt-4 divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-950/60">
                    {detail.contracts.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                        <div>
                          <Link
                            href={`/contracts/${c.id}`}
                            className="font-semibold text-white hover:text-indigo-300"
                          >
                            {c.title}
                          </Link>
                          <p className="text-slate-400">
                            Renews: {formatDate(c.renewalDate, session.organization.timezone)}
                          </p>
                        </div>
                        <div className="text-right space-y-1">
                          <div className="font-medium text-slate-200">
                            {formatMoney(c.annualizedAmount, c.currency)}/yr
                          </div>
                          <div className="flex items-center justify-end gap-1.5">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] ${statusBadgeClasses(c.status)}`}>
                              {formatStatusLabel(c.status)}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] ${riskBadgeClasses(c.riskLevel)}`}>
                              {formatRiskLabel(c.riskLevel)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-lg border border-dashed border-slate-800 bg-slate-950 px-3.5 py-3 text-xs text-slate-400">
                    No contracts linked to {vendor.name} yet.
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <VendorFormModal
        open={editOpen}
        initialVendor={vendor}
        onClose={() => setEditOpen(false)}
        onSuccess={() => {
          setEditOpen(false);
          setRefreshToken((t) => t + 1);
        }}
      />

      <ConfirmDialog
        open={archiveOpen}
        title={vendor?.status === "archived" ? "Restore vendor?" : "Archive vendor?"}
        description={
          vendor?.status === "archived"
            ? `Restore "${vendor?.name}" to active status?`
            : `Archive "${vendor?.name}"? Existing history stays intact.`
        }
        confirmLabel={vendor?.status === "archived" ? "Restore" : "Archive"}
        danger={vendor?.status !== "archived"}
        loading={actionLoading}
        onCancel={() => setArchiveOpen(false)}
        onConfirm={handleToggleArchive}
      />
    </AppShell>
  );
}
