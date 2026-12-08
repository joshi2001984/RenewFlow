"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import ImportContractsModal from "@/components/features/ImportContractsModal";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import EmptyState from "@/components/shared/EmptyState";
import { useAuthSession } from "@/lib/useAuthSession";
import {
  archiveContract,
  bulkActionContracts,
  deleteDraftContract,
  downloadContractsCsv,
  duplicateContract,
  getContractMeta,
  listContracts,
} from "@/lib/contractApi";
import {
  formatDate,
  formatMoney,
  riskBadgeClasses,
  statusBadgeClasses,
} from "@/lib/formatters";

function ContractsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState(() => ({
    search: "",
    status: searchParams.get("status") || "all",
    category: searchParams.get("category") || "",
    vendorId: searchParams.get("vendorId") || "",
    departmentId: searchParams.get("departmentId") || "",
    ownerId: searchParams.get("ownerId") || "",
    riskLevel: searchParams.get("riskLevel") || "",
    renewalWindowDays: searchParams.get("renewalWindow") || "",
    sortBy: "createdAt",
    sortOrder: "desc",
    page: 1,
    limit: 10,
  }));

  const [meta, setMeta] = useState({ vendors: [], departments: [], members: [] });
  const [data, setData] = useState({
    items: [],
    pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
    categories: [],
    counts: { all: 0, draft: 0, active: 0, pending_renewal: 0, cancelled: 0, archived: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkAction, setBulkAction] = useState("archive");
  const [bulkTargetId, setBulkTargetId] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);

  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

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
    getContractMeta()
      .then((res) => {
        if (!cancelled) setMeta(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;

    async function load() {
      try {
        const res = await listContracts(query);
        if (!cancelled) {
          setData(res.data);
          setSelectedIds([]);
          setError("");
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load contracts");
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [session, query, refreshToken]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setRefreshToken((t) => t + 1);
  }, []);

  function handleSort(column) {
    setQuery((prev) => ({
      ...prev,
      sortBy: column,
      sortOrder: prev.sortBy === column && prev.sortOrder === "asc" ? "desc" : "asc",
      page: 1,
    }));
  }

  function toggleSelectAll(checked) {
    setSelectedIds(checked ? data.items.map((c) => c.id) : []);
  }

  function toggleSelectOne(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleDuplicate(id) {
    setError("");
    try {
      const res = await duplicateContract(id);
      router.push(`/contracts/${res.data.id}/edit`);
    } catch (err) {
      setError(err.message || "Unable to duplicate contract");
    }
  }

  async function handleConfirmAction() {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      if (confirmState.type === "archive") {
        await archiveContract(confirmState.contract.id);
      } else if (confirmState.type === "delete") {
        await deleteDraftContract(confirmState.contract.id);
      }
      setConfirmState(null);
      triggerReload();
    } catch (err) {
      setError(err.message || "Action failed");
    } finally {
      setConfirmLoading(false);
    }
  }

  async function handleBulkApply() {
    if (selectedIds.length === 0) return;
    setBulkLoading(true);
    setError("");
    try {
      const payload = { ids: selectedIds, action: bulkAction };
      if (bulkAction === "assign_owner") payload.ownerId = bulkTargetId || null;
      if (bulkAction === "change_department") payload.departmentId = bulkTargetId || null;
      await bulkActionContracts(payload);
      setBulkTargetId("");
      triggerReload();
    } catch (err) {
      setError(err.message || "Bulk update failed");
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      await downloadContractsCsv(query);
    } catch (err) {
      setError(err.message || "CSV export failed");
    } finally {
      setExporting(false);
    }
  }

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading contracts...</p>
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
  const tz = session.organization?.timezone || "UTC";

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Contracts</h1>
            <p className="mt-1 text-sm text-slate-400">
              {data.counts.active} active, {data.counts.draft} drafts, {data.counts.archived} archived
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {canManage && (
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500"
              >
                Import CSV
              </button>
            )}
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting || data.pagination.total === 0}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 disabled:opacity-50"
            >
              {exporting ? "Exporting..." : "Export CSV"}
            </button>
            <Link
              href="/contracts/new"
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              + Add Contract
            </Link>
          </div>
        </div>

        {/* Filter bar */}
        <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-3 lg:grid-cols-6">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search contract or vendor..."
            className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <select
            value={query.status}
            onChange={(e) =>
              setQuery((p) => ({ ...p, status: e.target.value, page: 1 }))
            }
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="pending_renewal">Pending Renewal</option>
            <option value="cancelled">Cancelled</option>
            <option value="archived">Archived</option>
          </select>
          <select
            value={query.category}
            onChange={(e) =>
              setQuery((p) => ({ ...p, category: e.target.value, page: 1 }))
            }
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="">All Categories</option>
            {data.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={query.riskLevel}
            onChange={(e) =>
              setQuery((p) => ({ ...p, riskLevel: e.target.value, page: 1 }))
            }
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="">All Risk Levels</option>
            <option value="high">High Risk</option>
            <option value="medium">Medium Risk</option>
            <option value="low">Low Risk</option>
          </select>
          <select
            value={query.renewalWindowDays}
            onChange={(e) =>
              setQuery((p) => ({ ...p, renewalWindowDays: e.target.value, page: 1 }))
            }
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="">Any Renewal Date</option>
            <option value="30">Next 30 Days</option>
            <option value="60">Next 60 Days</option>
            <option value="90">Next 90 Days</option>
          </select>
        </div>

        {/* Bulk actions bar */}
        {canManage && selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-3 text-sm">
            <span className="font-medium text-indigo-200">
              {selectedIds.length} selected
            </span>
            <select
              value={bulkAction}
              onChange={(e) => {
                setBulkAction(e.target.value);
                setBulkTargetId("");
              }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            >
              <option value="archive">Archive selected</option>
              <option value="assign_owner">Assign owner</option>
              <option value="change_department">Change department</option>
            </select>
            {bulkAction === "assign_owner" && (
              <select
                value={bulkTargetId}
                onChange={(e) => setBulkTargetId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
              >
                <option value="">Unassigned</option>
                {meta.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}
            {bulkAction === "change_department" && (
              <select
                value={bulkTargetId}
                onChange={(e) => setBulkTargetId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
              >
                <option value="">Unassigned</option>
                {meta.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleBulkApply}
              disabled={bulkLoading}
              className="rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400"
            >
              {bulkLoading ? "Applying..." : "Apply"}
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400">
            Loading contracts...
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            title="No contracts match your filters"
            description="Create your first contract to track renewal dates, cancellation notice deadlines, and annualized spend."
            action={
              <Link
                href="/contracts/new"
                className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
              >
                + Add Contract
              </Link>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    {canManage && (
                      <th className="px-4 py-3 w-10">
                        <input
                          type="checkbox"
                          checked={
                            data.items.length > 0 &&
                            selectedIds.length === data.items.length
                          }
                          onChange={(e) => toggleSelectAll(e.target.checked)}
                          aria-label="Select all"
                        />
                      </th>
                    )}
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => handleSort("title")}>
                        Contract {query.sortBy === "title" ? (query.sortOrder === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => handleSort("amount")}>
                        Value {query.sortBy === "amount" ? (query.sortOrder === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => handleSort("renewalDate")}>
                        Renewal / Notice {query.sortBy === "renewalDate" ? (query.sortOrder === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => handleSort("riskScore")}>
                        Risk {query.sortBy === "riskScore" ? (query.sortOrder === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => handleSort("status")}>
                        Status {query.sortBy === "status" ? (query.sortOrder === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {data.items.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/40">
                      {canManage && (
                        <td className="px-4 py-3.5">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(c.id)}
                            onChange={() => toggleSelectOne(c.id)}
                            aria-label={`Select ${c.title}`}
                          />
                        </td>
                      )}
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/contracts/${c.id}`}
                          className="font-semibold text-white hover:text-indigo-300"
                        >
                          {c.title}
                        </Link>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {c.vendor?.name || "Vendor"} &bull; {c.department?.name || "No dept"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-white">
                          {formatMoney(c.amount, c.currency)}{" "}
                          <span className="text-xs font-normal text-slate-400">
                            / {c.billingFrequency}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          Annual: {formatMoney(c.annualizedAmount, c.currency)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="text-slate-200">
                          Renews: {formatDate(c.renewalDate, tz)}
                        </div>
                        <div className="text-slate-400">
                          Cancel by: {formatDate(c.cancellationDeadline, tz)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${riskBadgeClasses(
                            c.riskLevel
                          )}`}
                        >
                          {c.riskLevel} ({c.riskScore})
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClasses(
                            c.status
                          )}`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right space-x-2.5 whitespace-nowrap text-xs">
                        <Link
                          href={`/contracts/${c.id}`}
                          className="font-medium text-indigo-400 hover:text-indigo-300"
                        >
                          View
                        </Link>
                        {canManage && (
                          <Link
                            href={`/contracts/${c.id}/edit`}
                            className="font-medium text-slate-300 hover:text-white"
                          >
                            Edit
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDuplicate(c.id)}
                          className="font-medium text-slate-300 hover:text-white"
                        >
                          Duplicate
                        </button>
                        {canManage && c.status === "draft" && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({ type: "delete", contract: c })
                            }
                            className="font-medium text-rose-400 hover:text-rose-300"
                          >
                            Delete
                          </button>
                        )}
                        {canManage && c.status !== "archived" && c.status !== "draft" && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({ type: "archive", contract: c })
                            }
                            className="font-medium text-rose-400 hover:text-rose-300"
                          >
                            Archive
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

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

      <ImportContractsModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => {
          setImportOpen(false);
          triggerReload();
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.type === "delete" ? "Delete draft contract?" : "Archive contract?"
        }
        description={
          confirmState?.type === "delete"
            ? `Permanently delete draft "${confirmState?.contract?.title}"?`
            : `Archive "${confirmState?.contract?.title}"? Historical versions remain accessible.`
        }
        confirmLabel={confirmState?.type === "delete" ? "Delete Draft" : "Archive"}
        danger
        loading={confirmLoading}
        onCancel={() => setConfirmState(null)}
        onConfirm={handleConfirmAction}
      />
    </AppShell>
  );
}

export default function ContractsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
          <p className="text-sm">Loading contracts...</p>
        </div>
      }
    >
      <ContractsContent />
    </Suspense>
  );
}
