"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import VendorFormModal from "@/components/features/VendorFormModal";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import EmptyState from "@/components/shared/EmptyState";
import { useAuthSession } from "@/lib/useAuthSession";
import {
  archiveVendor,
  downloadVendorsCsv,
  listVendors,
  updateVendor,
} from "@/lib/vendorApi";

export default function VendorsPage() {
  const { session, loading: sessionLoading, error: sessionError, reload } = useAuthSession();

  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState({
    search: "",
    category: "",
    status: "active",
    sortBy: "createdAt",
    sortOrder: "desc",
    page: 1,
    limit: 10,
  });

  const [data, setData] = useState({
    items: [],
    pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
    categories: [],
    counts: { active: 0, archived: 0, all: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Debounce server-side search
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput, page: 1 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;

    async function fetchVendors() {
      try {
        const res = await listVendors(query);
        if (!cancelled) {
          setData(res.data);
          setError("");
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load vendors");
          setLoading(false);
        }
      }
    }

    fetchVendors();
    return () => {
      cancelled = true;
    };
  }, [session, query, refreshToken]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setRefreshToken((t) => t + 1);
  }, []);

  async function handleExport() {
    setExporting(true);
    setError("");
    try {
      await downloadVendorsCsv(query);
    } catch (err) {
      setError(err.message || "Failed to export CSV");
    } finally {
      setExporting(false);
    }
  }

  async function handleConfirmArchive() {
    if (!archiveTarget) return;
    setActionLoading(true);
    try {
      if (archiveTarget.status === "archived") {
        await updateVendor(archiveTarget.id, { status: "active" });
      } else {
        await archiveVendor(archiveTarget.id);
      }
      setArchiveTarget(null);
      triggerReload();
    } catch (err) {
      setError(err.message || "Unable to update vendor status");
    } finally {
      setActionLoading(false);
    }
  }

  function handleSort(column) {
    setQuery((prev) => ({
      ...prev,
      sortBy: column,
      sortOrder: prev.sortBy === column && prev.sortOrder === "asc" ? "desc" : "asc",
      page: 1,
    }));
  }

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading vendors...</p>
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

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Vendors</h1>
            <p className="mt-1 text-sm text-slate-400">
              Manage your organization&apos;s SaaS providers and contract vendors ({data.counts.active} active,{" "}
              {data.counts.archived} archived).
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting || data.pagination.total === 0}
              className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 disabled:opacity-50"
            >
              {exporting ? "Exporting..." : "Export CSV"}
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setEditingVendor(null);
                  setModalOpen(true);
                }}
                className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
              >
                + Add Vendor
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-4">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search vendor name, contact, category..."
            className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <select
            value={query.category}
            onChange={(e) =>
              setQuery((p) => ({ ...p, category: e.target.value, page: 1 }))
            }
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All categories</option>
            {data.categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            value={query.status}
            onChange={(e) =>
              setQuery((p) => ({ ...p, status: e.target.value, page: 1 }))
            }
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="active">Active ({data.counts.active})</option>
            <option value="archived">Archived ({data.counts.archived})</option>
            <option value="all">All ({data.counts.all})</option>
          </select>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400">
            Loading vendor directory...
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            title="No vendors match your filters"
            description={
              data.counts.all === 0
                ? "Add your first vendor (such as AWS, Slack, or Figma) before creating contracts."
                : "Try adjusting your search query, category, or status filter."
            }
            action={
              canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingVendor(null);
                    setModalOpen(true);
                  }}
                  className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
                >
                  + Add Vendor
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort("name")}
                        className="hover:text-white"
                      >
                        Vendor {query.sortBy === "name" ? (query.sortOrder === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort("category")}
                        className="hover:text-white"
                      >
                        Category {query.sortBy === "category" ? (query.sortOrder === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-4 py-3">Primary Contact</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort("status")}
                        className="hover:text-white"
                      >
                        Status {query.sortBy === "status" ? (query.sortOrder === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {data.items.map((vendor) => (
                    <tr key={vendor.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/vendors/${vendor.id}`}
                          className="font-semibold text-white hover:text-indigo-300"
                        >
                          {vendor.name}
                        </Link>
                        {vendor.website && (
                          <p className="mt-0.5 text-xs text-slate-400 truncate max-w-xs">
                            {vendor.website}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-300">{vendor.category}</td>
                      <td className="px-4 py-3.5 text-slate-300">
                        <div>{vendor.contact?.name || "—"}</div>
                        {vendor.contact?.email && (
                          <div className="text-xs text-slate-400">{vendor.contact.email}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            vendor.status === "active"
                              ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : "border border-slate-700 bg-slate-800 text-slate-400"
                          }`}
                        >
                          {vendor.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right space-x-3 whitespace-nowrap">
                        <Link
                          href={`/vendors/${vendor.id}`}
                          className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
                        >
                          View
                        </Link>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVendor(vendor);
                                setModalOpen(true);
                              }}
                              className="text-xs font-medium text-slate-300 hover:text-white"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(vendor)}
                              className="text-xs font-medium text-rose-400 hover:text-rose-300"
                            >
                              {vendor.status === "archived" ? "Restore" : "Archive"}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
              <div className="flex items-center gap-3">
                <span>
                  Total: <strong className="text-slate-200">{data.pagination.total}</strong>
                </span>
                <select
                  value={query.limit}
                  onChange={(e) =>
                    setQuery((p) => ({ ...p, limit: Number(e.target.value), page: 1 }))
                  }
                  className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-200"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={data.pagination.page <= 1}
                  onClick={() => setQuery((p) => ({ ...p, page: p.page - 1 }))}
                  className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40"
                >
                  Previous
                </button>
                <span>
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  onClick={() => setQuery((p) => ({ ...p, page: p.page + 1 }))}
                  className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <VendorFormModal
        open={modalOpen}
        initialVendor={editingVendor}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {
          setModalOpen(false);
          triggerReload();
        }}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={
          archiveTarget?.status === "archived" ? "Restore vendor?" : "Archive vendor?"
        }
        description={
          archiveTarget?.status === "archived"
            ? `Restore "${archiveTarget?.name}" back to active vendors?`
            : `Archive "${archiveTarget?.name}"? Archived vendors stay preserved for historical contracts.`
        }
        confirmLabel={archiveTarget?.status === "archived" ? "Restore" : "Archive"}
        danger={archiveTarget?.status !== "archived"}
        loading={actionLoading}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={handleConfirmArchive}
      />
    </AppShell>
  );
}
