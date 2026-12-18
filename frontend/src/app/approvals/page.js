"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import EmptyState from "@/components/shared/EmptyState";
import { AppPageSkeleton, ListSkeleton } from "@/components/shared/Skeleton";
import {
  formatBillingFrequency,
  formatDate,
  formatDateTime,
  formatDecisionLabel,
  formatMoney,
  formatStatusLabel,
  statusBadgeClasses,
} from "@/lib/formatters";
import {
  approveRenewalRequest,
  completeRenewalRequest,
  getRenewalRequest,
  listApprovalRequests,
  rejectRenewalRequest,
  requestChangesOnRenewal,
} from "@/lib/renewalApi";
import { useAuthSession } from "@/lib/useAuthSession";

const TABS = [
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "changes_requested", label: "Changes Requested" },
  { id: "rejected", label: "Rejected" },
  { id: "completed", label: "Completed" },
  { id: "all", label: "All Requests" },
];

function ApprovalsContent() {
  const searchParams = useSearchParams();
  const initialRequestId = searchParams.get("requestId") || "";
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [tab, setTab] = useState(initialRequestId ? "all" : "pending");
  const [data, setData] = useState({
    items: [],
    counts: { pending: 0, approved: 0, rejected: 0, changes_requested: 0, completed: 0, all: 0 },
  });
  const [selectedId, setSelectedId] = useState(initialRequestId);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);

  const [actionModal, setActionModal] = useState(null); // { type: 'approve' | 'reject' | 'changes' | 'complete' }
  const [actionText, setActionText] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;

    async function load() {
      try {
        const res = await listApprovalRequests({ status: tab });
        if (!cancelled) {
          setData(res.data);
          setError("");
          setLoading(false);
          if (!selectedId && res.data.items.length > 0) {
            setSelectedId(res.data.items[0].id);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load approvals");
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [session, tab, refreshToken, selectedId]);

  useEffect(() => {
    if (!session || !selectedId) {
      return undefined;
    }
    let cancelled = false;
    getRenewalRequest(selectedId)
      .then((res) => {
        if (!cancelled) setSelectedDetail(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session, selectedId, refreshToken]);

  async function handleExecuteAction() {
    if (!selectedDetail || !actionModal) return;
    setError("");

    if (
      (actionModal.type === "reject" || actionModal.type === "changes") &&
      actionText.trim().length < 2
    ) {
      setError("Please enter a clear reason/comment.");
      return;
    }

    setActionLoading(true);
    try {
      if (actionModal.type === "approve") {
        await approveRenewalRequest(selectedDetail.id, actionText.trim());
      } else if (actionModal.type === "reject") {
        await rejectRenewalRequest(selectedDetail.id, actionText.trim());
      } else if (actionModal.type === "changes") {
        await requestChangesOnRenewal(selectedDetail.id, actionText.trim());
      } else if (actionModal.type === "complete") {
        await completeRenewalRequest(selectedDetail.id);
      }
      setActionModal(null);
      setActionText("");
      setRefreshToken((t) => t + 1);
    } catch (err) {
      setError(err.message || "Unable to process approval action");
    } finally {
      setActionLoading(false);
    }
  }

  if (sessionLoading) {
    return <AppPageSkeleton rows={4} />;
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

  const canApprove = session.role === "Admin" || session.role === "Finance";
  const tz = session.organization?.timezone || "UTC";

  return (
    <AppShell session={session}>
      <div className="w-full space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Approvals</h1>
          <p className="mt-1 text-sm text-slate-400">
            Review renewal and cancellation requests, compare terms, and explicitly apply approved updates.
          </p>
        </div>

        {/* Status Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setSelectedId("");
                setSelectedDetail(null);
                setLoading(true);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                tab === t.id
                  ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {t.label} ({data.counts[t.id] ?? 0})
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <ListSkeleton items={4} />
        ) : data.items.length === 0 ? (
          <EmptyState
            title="No renewal requests in this tab"
            description="Start a renewal or cancellation review from the Renewal Center to see requests here."
            action={
              <Link
                href="/renewals"
                className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
              >
                Open Renewal Center
              </Link>
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* List */}
            <div className="lg:col-span-5 space-y-2.5">
              {data.items.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setSelectedId(req.id)}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    selectedId === req.id
                      ? "border-indigo-500 bg-indigo-500/10"
                      : "border-slate-800 bg-slate-900 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white text-sm truncate">
                      {req.contract?.title || "Contract"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusBadgeClasses(
                        req.status === "pending"
                          ? "pending_renewal"
                          : req.status === "approved" || req.status === "completed"
                          ? "active"
                          : req.status === "rejected"
                          ? "cancelled"
                          : "draft"
                      )}`}
                    >
                      {formatStatusLabel(req.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {req.contract?.vendorName} &bull; Decision:{" "}
                    <strong className="text-slate-200">{formatDecisionLabel(req.decision)}</strong>
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Requested by {req.requestedBy?.name || "Member"} on{" "}
                    {formatDate(req.createdAt, tz)}
                  </p>
                </button>
              ))}
            </div>

            {/* Detail Panel */}
            <div className="lg:col-span-7">
              {!selectedDetail ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
                  Select a request to inspect terms and take action.
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-white">
                        {selectedDetail.contract?.title}
                      </h2>
                      <p className="text-xs text-slate-400 mt-1">
                        {selectedDetail.contract?.vendorName} &bull; Requested by{" "}
                        {selectedDetail.requestedBy?.name}
                      </p>
                    </div>
                    <Link
                      href={`/contracts/${selectedDetail.contractId}`}
                      className="text-xs font-medium text-indigo-400 hover:underline"
                    >
                      Open Contract &rarr;
                    </Link>
                  </div>

                  {/* Original vs Requested Comparison */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs space-y-2">
                      <p className="font-semibold uppercase tracking-wider text-slate-400">
                        Current Contract Terms
                      </p>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Amount</span>
                        <span className="text-slate-200 font-medium">
                          {formatMoney(
                            selectedDetail.originalAmount,
                            selectedDetail.originalCurrency
                          )}{" "}
                          / {formatBillingFrequency(selectedDetail.originalBillingFrequency)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Renewal Date</span>
                        <span className="text-slate-200">
                          {formatDate(selectedDetail.originalRenewalDate, tz)}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4 text-xs space-y-2">
                      <p className="font-semibold uppercase tracking-wider text-indigo-300">
                        Requested ({formatDecisionLabel(selectedDetail.decision)})
                      </p>
                      {selectedDetail.decision === "renew" ? (
                        <>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Proposed Amount</span>
                            <span className="text-white font-semibold">
                              {formatMoney(
                                selectedDetail.proposedAmount,
                                selectedDetail.originalCurrency
                              )}{" "}
                              / {formatBillingFrequency(selectedDetail.proposedBillingFrequency)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Cost Difference</span>
                            <span
                              className={
                                (selectedDetail.costDifference || 0) > 0
                                  ? "text-amber-300 font-semibold"
                                  : "text-emerald-300 font-semibold"
                              }
                            >
                              {(selectedDetail.costDifference || 0) >= 0 ? "+" : ""}
                              {formatMoney(
                                selectedDetail.costDifference || 0,
                                selectedDetail.originalCurrency
                              )}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Term</span>
                            <span className="text-white">
                              {selectedDetail.proposedTermMonths} months
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Cancel Date</span>
                            <span className="text-rose-300 font-semibold">
                              {formatDate(selectedDetail.intendedCancellationDate, tz)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Notice Confirmed</span>
                            <span className="text-white">
                              {selectedDetail.noticeConfirmed ? "Yes" : "No"}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-sm space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Reason &amp; Notes
                    </p>
                    <p className="text-white">{selectedDetail.reason}</p>
                    {selectedDetail.notes && (
                      <p className="text-slate-400 text-xs">{selectedDetail.notes}</p>
                    )}
                    {selectedDetail.decisionComment && (
                      <p className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300">
                        <strong>Reviewer note:</strong> {selectedDetail.decisionComment}
                      </p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
                    {canApprove && selectedDetail.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActionText("");
                            setActionModal({ type: "approve" });
                          }}
                          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActionText("");
                            setActionModal({ type: "changes" });
                          }}
                          className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
                        >
                          Request Changes
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActionText("");
                            setActionModal({ type: "reject" });
                          }}
                          className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
                        >
                          Reject
                        </button>
                      </>
                    )}

                    {canApprove && selectedDetail.status === "approved" && (
                      <button
                        type="button"
                        onClick={() => {
                          setActionText("");
                          setActionModal({ type: "complete" });
                        }}
                        className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
                      >
                        Complete &amp; Apply to Contract
                      </button>
                    )}

                    {["changes_requested", "draft"].includes(selectedDetail.status) &&
                      (canApprove ||
                        selectedDetail.requestedBy?.id === session.user.id) && (
                        <Link
                          href={`/renewals/${selectedDetail.contractId}/review?requestId=${selectedDetail.id}`}
                          className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
                        >
                          Edit &amp; Resubmit
                        </Link>
                      )}
                  </div>

                  {selectedDetail.comments?.length > 0 && (
                    <div className="border-t border-slate-800 pt-4 space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Decision Timeline
                      </p>
                      {selectedDetail.comments.map((cm) => (
                        <div
                          key={cm.id}
                          className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                        >
                          <div className="flex justify-between text-slate-400">
                            <span className="font-medium text-slate-200">
                              {cm.user?.name || "Reviewer"}
                            </span>
                            <span>{formatDateTime(cm.createdAt, tz)}</span>
                          </div>
                          <p className="mt-1 text-slate-300">{cm.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Confirmation / Reason Modal */}
      {actionModal && (actionModal.type === "approve" || actionModal.type === "complete") && (
        <ConfirmDialog
          open
          title={
            actionModal.type === "complete"
              ? "Complete & apply terms to contract?"
              : "Approve renewal request?"
          }
          description={
            actionModal.type === "complete"
              ? "This will update the contract's terms/status, create a new ContractVersion snapshot, and write an AuditLog entry."
              : "Approving marks this request ready for completion without immediately modifying contract terms."
          }
          confirmLabel={
            actionModal.type === "complete" ? "Apply to Contract" : "Approve Request"
          }
          loading={actionLoading}
          onCancel={() => setActionModal(null)}
          onConfirm={handleExecuteAction}
        />
      )}

      {actionModal && (actionModal.type === "reject" || actionModal.type === "changes") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">
              {actionModal.type === "reject"
                ? "Reject Renewal Request"
                : "Request Changes"}
            </h2>
            <textarea
              rows={3}
              value={actionText}
              onChange={(e) => setActionText(e.target.value)}
              placeholder={
                actionModal.type === "reject"
                  ? "Enter reason for rejection..."
                  : "Describe what needs to be updated..."
              }
              className="rf-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 p-3 text-sm text-white"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="rf-btn-secondary rounded-xl border border-slate-700/80 px-4 py-2 text-xs text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteAction}
                disabled={actionLoading}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                  actionModal.type === "reject"
                    ? "bg-rose-600 hover:bg-rose-500"
                    : "bg-amber-600 hover:bg-amber-500"
                }`}
              >
                {actionLoading ? "Saving..." : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function ApprovalsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
          <p className="text-sm">Loading...</p>
        </div>
      }
    >
      <ApprovalsContent />
    </Suspense>
  );
}
