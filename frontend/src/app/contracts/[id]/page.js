"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { useAuthSession } from "@/lib/useAuthSession";
import {
  archiveContract,
  deleteContractDocument,
  deleteDraftContract,
  duplicateContract,
  getContractById,
  getContractHistory,
  getDocumentDownloadUrl,
  listContractComments,
  postContractComment,
  uploadContractDocument,
} from "@/lib/contractApi";
import {
  daysUntil,
  formatAuditAction,
  formatBillingFrequency,
  formatDate,
  formatDateTime,
  formatMoney,
  formatRiskLabel,
  formatStatusLabel,
  riskBadgeClasses,
  statusBadgeClasses,
} from "@/lib/formatters";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "renewal", label: "Renewal" },
  { id: "documents", label: "Documents" },
  { id: "activity", label: "Activity" },
  { id: "comments", label: "Comments" },
];

export default function ContractDetailPage() {
  const params = useParams();
  const router = useRouter();
  const contractId = params?.id;
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [tab, setTab] = useState("overview");
  const [detail, setDetail] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);

  const [uploading, setUploading] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!session || !contractId) return undefined;
    let cancelled = false;

    async function load() {
      try {
        const res = await getContractById(contractId);
        if (!cancelled) {
          setDetail(res.data);
          setError("");
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load contract");
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [session, contractId, refreshToken]);

  useEffect(() => {
    if (!session || !contractId) return undefined;
    let cancelled = false;

    if (tab === "activity") {
      getContractHistory(contractId)
        .then((res) => {
          if (!cancelled) setHistoryData(res.data);
        })
        .catch(() => {});
    } else if (tab === "comments") {
      listContractComments(contractId)
        .then((res) => {
          if (!cancelled) setComments(res.data?.items || []);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [session, contractId, tab, refreshToken]);

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      await uploadContractDocument(contractId, file);
      setRefreshToken((t) => t + 1);
    } catch (err) {
      setError(err.message || "PDF upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handlePostComment(e) {
    e.preventDefault();
    const text = commentBody.trim();
    if (!text) return;
    setPostingComment(true);
    setError("");
    try {
      const res = await postContractComment(contractId, text);
      setComments((prev) => [...prev, res.data]);
      setCommentBody("");
      setRefreshToken((t) => t + 1);
    } catch (err) {
      setError(err.message || "Failed to post comment");
    } finally {
      setPostingComment(false);
    }
  }

  async function handleDuplicate() {
    setError("");
    try {
      const res = await duplicateContract(contractId);
      router.push(`/contracts/${res.data.id}/edit`);
    } catch (err) {
      setError(err.message || "Failed to duplicate contract");
    }
  }

  async function handleConfirmAction() {
    if (!confirmState) return;
    setActionLoading(true);
    try {
      if (confirmState.type === "archive") {
        await archiveContract(contractId);
        setConfirmState(null);
        setRefreshToken((t) => t + 1);
      } else if (confirmState.type === "delete_draft") {
        await deleteDraftContract(contractId);
        router.push("/contracts");
      } else if (confirmState.type === "delete_doc") {
        await deleteContractDocument(confirmState.doc.id);
        setConfirmState(null);
        setRefreshToken((t) => t + 1);
      }
    } catch (err) {
      setError(err.message || "Action failed");
    } finally {
      setActionLoading(false);
    }
  }

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading contract...</p>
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
  const c = detail?.contract;
  const documents = detail?.documents || [];
  const renewalDaysLeft = c?.renewalDate ? daysUntil(c.renewalDate) : null;
  const cancelDaysLeft = c?.cancellationDeadline ? daysUntil(c.cancellationDeadline) : null;

  return (
    <AppShell session={session}>
      <div className="w-full space-y-6">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Link href="/contracts" className="hover:text-white">
            Contracts
          </Link>
          <span>/</span>
          <span className="text-slate-200">{c?.title || "Contract Details"}</span>
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400">
            Loading contract details...
          </div>
        ) : !c ? (
          <div className="rounded-xl border border-rose-500/30 bg-slate-900 p-6">
            <p className="text-sm text-rose-300">{error || "Contract not found"}</p>
            <Link
              href="/contracts"
              className="mt-4 inline-block text-sm font-medium text-indigo-400"
            >
              &larr; Back to Contracts
            </Link>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-white">{c.title}</h1>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClasses(
                      c.status
                    )}`}
                  >
                    {formatStatusLabel(c.status)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${riskBadgeClasses(
                      c.riskLevel
                    )}`}
                  >
                    {formatRiskLabel(c.riskLevel, { withSuffix: true })} ({c.riskScore}/100)
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-slate-400">
                  Vendor:{" "}
                  <Link
                    href={`/vendors/${c.vendorId}`}
                    className="text-indigo-400 hover:underline"
                  >
                    {c.vendor?.name || "Vendor"}
                  </Link>{" "}
                  &bull; {c.category} &bull; Version {c.version}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {["active", "pending_renewal"].includes(c.status) && (
                  <Link
                    href={`/renewals/${c.id}/review`}
                    className="rf-btn-primary rounded-xl bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
                  >
                    Start Renewal Review
                  </Link>
                )}
                {canManage && (
                  <Link
                    href={`/contracts/${c.id}/edit`}
                    className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
                  >
                    Edit
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleDuplicate}
                  className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
                >
                  Duplicate
                </button>
                {canManage && c.status === "draft" && (
                  <button
                    type="button"
                    onClick={() => setConfirmState({ type: "delete_draft" })}
                    className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200"
                  >
                    Delete Draft
                  </button>
                )}
                {canManage && c.status !== "archived" && c.status !== "draft" && (
                  <button
                    type="button"
                    onClick={() => setConfirmState({ type: "archive" })}
                    className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200"
                  >
                    Archive
                  </button>
                )}
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {error}
              </div>
            )}

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                    tab === t.id
                      ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {t.label}
                  {t.id === "documents" && ` (${documents.length})`}
                  {t.id === "comments" &&
                    detail?.commentsCount !== undefined &&
                    ` (${detail.commentsCount})`}
                </button>
              ))}
            </div>

            {/* Tab 1: Overview */}
            {tab === "overview" && (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                  <h2 className="text-base font-semibold text-white">Terms &amp; Value</h2>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Billing Amount</dt>
                      <dd className="font-medium text-white">
                        {formatMoney(c.amount, c.currency)} / {formatBillingFrequency(c.billingFrequency)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Annualized Spend</dt>
                      <dd className="font-medium text-indigo-300">
                        {c.billingFrequency === "one_time"
                          ? "One-time (excluded)"
                          : formatMoney(c.annualizedAmount, c.currency)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Payment Terms</dt>
                      <dd className="text-slate-200">{c.paymentTerms}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Department</dt>
                      <dd className="text-slate-200">{c.department?.name || "Unassigned"}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Contract Owner</dt>
                      <dd className="text-slate-200">{c.owner?.name || "Unassigned"}</dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                  <h2 className="text-base font-semibold text-white">Dates &amp; Scope</h2>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Start Date</dt>
                      <dd className="text-slate-200">{formatDate(c.startDate, tz)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">End Date</dt>
                      <dd className="text-slate-200">{formatDate(c.endDate, tz)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Renewal Date</dt>
                      <dd className="text-slate-200">{formatDate(c.renewalDate, tz)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Cancellation Deadline</dt>
                      <dd className="font-medium text-amber-300">
                        {formatDate(c.cancellationDeadline, tz)}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-4 border-t border-slate-800 pt-3 text-sm text-slate-300">
                    {c.description || "No scope description provided."}
                  </p>
                </div>
              </div>
            )}

            {/* Tab 2: Renewal & Risk */}
            {tab === "renewal" && (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-3">
                  <h2 className="text-base font-semibold text-white">Renewal Countdown</h2>
                  <dl className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Auto-renew</dt>
                      <dd className="text-slate-200">{c.autoRenew ? "Enabled" : "Manual"}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Notice Period</dt>
                      <dd className="text-slate-200">{c.noticeDays} days</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Days to Cancellation Deadline</dt>
                      <dd className="font-semibold text-amber-300">
                        {cancelDaysLeft !== null ? `${cancelDaysLeft} days` : "—"}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Days to Renewal</dt>
                      <dd className="font-semibold text-white">
                        {renewalDaysLeft !== null ? `${renewalDaysLeft} days` : "—"}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-white">Risk Score Breakdown</h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${riskBadgeClasses(
                        c.riskLevel
                      )}`}
                    >
                      {c.riskScore}/100 ({formatRiskLabel(c.riskLevel)})
                    </span>
                  </div>
                  {c.riskReasons?.length > 0 ? (
                    <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300">
                      {c.riskReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-emerald-300">
                      No risk factors flagged for this contract.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: Documents */}
            {tab === "documents" && (
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">Contract Documents (PDF)</h2>
                    <p className="text-xs text-slate-400">
                      Private tenant-scoped storage. Only PDFs up to 10 MB are accepted.
                    </p>
                  </div>
                  <label className="rf-btn-primary cursor-pointer rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400">
                    {uploading ? "Uploading..." : "+ Upload PDF"}
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      disabled={uploading}
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {documents.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
                    No PDF documents uploaded yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60">
                    {documents.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-white">{doc.originalName}</p>
                          <p className="text-xs text-slate-400">
                            {(doc.size / 1024).toFixed(1)} KB &bull; Uploaded by{" "}
                            {doc.uploadedBy?.name || "Member"} on{" "}
                            {formatDateTime(doc.createdAt, tz)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          <a
                            href={getDocumentDownloadUrl(doc.id, false)}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-indigo-400 hover:text-indigo-300"
                          >
                            Preview
                          </a>
                          <a
                            href={getDocumentDownloadUrl(doc.id, true)}
                            className="font-medium text-slate-300 hover:text-white"
                          >
                            Download
                          </a>
                          {(canManage || doc.uploadedBy?.id === session.user.id) && (
                            <button
                              type="button"
                              onClick={() => setConfirmState({ type: "delete_doc", doc })}
                              className="font-medium text-rose-400 hover:text-rose-300"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Tab 4: Activity & Versions */}
            {tab === "activity" && (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-3">
                  <h2 className="text-base font-semibold text-white">Version History</h2>
                  {!historyData ? (
                    <p className="text-sm text-slate-400">Loading versions...</p>
                  ) : historyData.versions.length === 0 ? (
                    <p className="text-sm text-slate-400">No versions recorded.</p>
                  ) : (
                    <ul className="space-y-3">
                      {historyData.versions.map((v) => (
                        <li
                          key={v.id}
                          className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between text-slate-200 font-semibold">
                            <span>Version {v.version}</span>
                            <span className="text-slate-400 font-normal">
                              {formatDateTime(v.createdAt, tz)}
                            </span>
                          </div>
                          <p className="text-slate-300">Reason: {v.reason}</p>
                          <p className="text-slate-400">
                            By {v.changedBy?.name || "Member"} &bull;{" "}
                            {formatMoney(v.snapshot.amount, v.snapshot.currency)} /{" "}
                            {formatBillingFrequency(v.snapshot.billingFrequency)} ({formatStatusLabel(v.snapshot.status)})
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-3">
                  <h2 className="text-base font-semibold text-white">Audit Events</h2>
                  {!historyData ? (
                    <p className="text-sm text-slate-400">Loading audit events...</p>
                  ) : historyData.auditLogs.length === 0 ? (
                    <p className="text-sm text-slate-400">No audit events recorded.</p>
                  ) : (
                    <ul className="space-y-2.5">
                      {historyData.auditLogs.map((a) => (
                        <li
                          key={a.id}
                          className="rounded-lg border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-indigo-300">
                              {formatAuditAction(a.action)}
                            </span>
                            <span className="text-slate-400">
                              {formatDateTime(a.createdAt, tz)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-400">
                            Actor: {a.actor?.name || "System"}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* Tab 5: Comments */}
            {tab === "comments" && (
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
                <h2 className="text-base font-semibold text-white">Internal Discussion</h2>

                <form onSubmit={handlePostComment} className="space-y-3">
                  <textarea
                    rows={3}
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder="Add a note for Finance or your team..."
                    className="rf-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={postingComment || !commentBody.trim()}
                      className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
                    >
                      {postingComment ? "Posting..." : "Post Comment"}
                    </button>
                  </div>
                </form>

                {comments.length === 0 ? (
                  <p className="text-sm text-slate-400">No comments yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {comments.map((cm) => (
                      <li
                        key={cm.id}
                        className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-sm"
                      >
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span className="font-semibold text-slate-200">
                            {cm.user?.name || "Member"}
                          </span>
                          <span>{formatDateTime(cm.createdAt, tz)}</span>
                        </div>
                        <p className="mt-1.5 text-slate-200 whitespace-pre-line">{cm.body}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.type === "delete_draft"
            ? "Delete draft contract?"
            : confirmState?.type === "delete_doc"
            ? "Remove PDF document?"
            : "Archive contract?"
        }
        description={
          confirmState?.type === "delete_doc"
            ? `Remove "${confirmState?.doc?.originalName}" permanently?`
            : confirmState?.type === "delete_draft"
            ? `Delete draft "${c?.title}" permanently?`
            : `Archive "${c?.title}"?`
        }
        confirmLabel="Confirm"
        danger
        loading={actionLoading}
        onCancel={() => setConfirmState(null)}
        onConfirm={handleConfirmAction}
      />
    </AppShell>
  );
}
