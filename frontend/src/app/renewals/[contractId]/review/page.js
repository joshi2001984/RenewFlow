"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import Select from "@/components/ui/Select";
import { getContractById } from "@/lib/contractApi";
import {
  formatBillingFrequency,
  formatDate,
  formatMoney,
  formatRiskLabel,
  riskBadgeClasses,
  toDateInputValue,
} from "@/lib/formatters";
import {
  getRenewalRequest,
  resubmitRenewalRequest,
  submitContractRenewalRequest,
} from "@/lib/renewalApi";
import { useAuthSession } from "@/lib/useAuthSession";

function ReviewFormBody({ session, contract, existingRequest }) {
  const router = useRouter();
  const tz = session.organization?.timezone || "UTC";

  const [decision, setDecision] = useState(existingRequest?.decision || "renew");
  const [proposedAmountMajor, setProposedAmountMajor] = useState(
    existingRequest?.proposedAmount !== null && existingRequest?.proposedAmount !== undefined
      ? (existingRequest.proposedAmount / 100).toFixed(2)
      : (contract.amount / 100).toFixed(2)
  );
  const [proposedTermMonths, setProposedTermMonths] = useState(
    existingRequest?.proposedTermMonths
      ? String(existingRequest.proposedTermMonths)
      : contract.billingFrequency === "monthly"
      ? "1"
      : contract.billingFrequency === "quarterly"
      ? "3"
      : "12"
  );
  const [proposedBillingFrequency, setProposedBillingFrequency] = useState(
    existingRequest?.proposedBillingFrequency || contract.billingFrequency
  );
  const [intendedCancellationDate, setIntendedCancellationDate] = useState(
    toDateInputValue(existingRequest?.intendedCancellationDate) ||
      toDateInputValue(contract.cancellationDeadline || contract.renewalDate)
  );
  const [noticeConfirmed, setNoticeConfirmed] = useState(
    Boolean(existingRequest?.noticeConfirmed)
  );
  const [reason, setReason] = useState(existingRequest?.reason || "");
  const [notes, setNotes] = useState(existingRequest?.notes || "");

  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isResubmit = existingRequest?.status === "changes_requested";
  const parsedProposedMinor = Math.round((Number(proposedAmountMajor) || 0) * 100);
  const diffMinor = parsedProposedMinor - contract.amount;

  async function handleSubmit(action) {
    setFormError("");
    const errors = {};

    if (action === "submit") {
      if (reason.trim().length < 2) errors.reason = "Please enter a business reason";
      if (decision === "renew") {
        if (proposedAmountMajor === "" || !Number.isFinite(Number(proposedAmountMajor))) {
          errors.proposedAmount = "Enter proposed renewal amount";
        }
        if (!Number.isInteger(Number(proposedTermMonths)) || Number(proposedTermMonths) < 1) {
          errors.proposedTermMonths = "Enter proposed term in months";
        }
      } else {
        if (!intendedCancellationDate) {
          errors.intendedCancellationDate = "Select intended cancellation date";
        }
        if (!noticeConfirmed) {
          errors.noticeConfirmed = "Please confirm the cancellation notice requirement";
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      ...(existingRequest?.id ? { requestId: existingRequest.id } : {}),
      action,
      decision,
      proposedAmount: decision === "renew" ? parsedProposedMinor : null,
      proposedTermMonths: decision === "renew" ? Number(proposedTermMonths) : null,
      proposedBillingFrequency: decision === "renew" ? proposedBillingFrequency : null,
      intendedCancellationDate: decision === "cancel" ? intendedCancellationDate || null : null,
      noticeConfirmed: decision === "cancel" ? noticeConfirmed : false,
      reason: reason.trim(),
      notes: notes.trim(),
    };

    setSubmitting(true);
    try {
      const res =
        isResubmit && action === "submit"
          ? await resubmitRenewalRequest(existingRequest.id, payload)
          : await submitContractRenewalRequest(contract.id, payload);
      router.push(
        action === "save_draft"
          ? "/renewals"
          : `/approvals?requestId=${res.data.id}`
      );
      router.refresh();
    } catch (err) {
      const nextErrors = {};
      if (Array.isArray(err.errors)) {
        for (const item of err.errors) {
          if (item.field) nextErrors[item.field] = item.message;
        }
      }
      setFieldErrors(nextErrors);
      setFormError(err.message || "Unable to submit renewal review");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Contract Summary Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">{contract.title}</h2>
            <p className="text-sm text-slate-400">
              {contract.vendor?.name || "Vendor"} &bull;{" "}
              {formatMoney(contract.amount, contract.currency)} /{" "}
              {formatBillingFrequency(contract.billingFrequency)}
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${riskBadgeClasses(
              contract.riskLevel
            )}`}
          >
            {formatRiskLabel(contract.riskLevel, { withSuffix: true })} ({contract.riskScore})
          </span>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3 text-xs border-t border-slate-800 pt-4">
          <div>
            <span className="text-slate-400">Renewal Date</span>
            <p className="mt-0.5 text-sm font-medium text-white">
              {formatDate(contract.renewalDate, tz)}
            </p>
          </div>
          <div>
            <span className="text-slate-400">Cancellation Notice Deadline</span>
            <p className="mt-0.5 text-sm font-medium text-amber-300">
              {formatDate(contract.cancellationDeadline, tz)} ({contract.noticeDays}d notice)
            </p>
          </div>
          <div>
            <span className="text-slate-400">Annualized Spend</span>
            <p className="mt-0.5 text-sm font-medium text-white">
              {formatMoney(contract.annualizedAmount, contract.currency)}
            </p>
          </div>
        </div>
      </div>

      {existingRequest?.status === "changes_requested" && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <strong>Changes requested by approver:</strong> {existingRequest.decisionComment}
        </div>
      )}

      {formError && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {formError}
        </div>
      )}

      {/* Decision Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit("submit");
        }}
        className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-5"
        noValidate
      >
        <div>
          <span className="block text-sm font-medium text-slate-200 mb-2">
            Renewal Decision *
          </span>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              {
                id: "renew",
                title: "Renew Contract",
                desc: "Propose renewal amount and term length for approval.",
              },
              {
                id: "cancel",
                title: "Cancel Contract",
                desc: "Request cancellation before the notice deadline.",
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDecision(opt.id)}
                className={`rounded-xl border p-4 text-left transition ${
                  decision === opt.id
                    ? "border-indigo-500 bg-indigo-500/15"
                    : "border-slate-700 bg-slate-950/60 hover:border-slate-600"
                }`}
              >
                <div className="text-sm font-semibold text-white">{opt.title}</div>
                <div className="mt-1 text-xs text-slate-400">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {decision === "renew" ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="proposedAmount" className="block text-sm font-medium text-slate-200">
                Proposed amount ({contract.currency}) *
              </label>
              <input
                id="proposedAmount"
                type="number"
                step="0.01"
                min="0"
                value={proposedAmountMajor}
                onChange={(e) => setProposedAmountMajor(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
              <p className="mt-1 text-xs text-slate-400">
                Difference:{" "}
                <span className={diffMinor > 0 ? "text-amber-300" : "text-emerald-300"}>
                  {diffMinor >= 0 ? "+" : ""}
                  {formatMoney(diffMinor, contract.currency)}
                </span>
              </p>
              {fieldErrors.proposedAmount && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.proposedAmount}</p>
              )}
            </div>

            <div>
              <label htmlFor="proposedTermMonths" className="block text-sm font-medium text-slate-200">
                Proposed term (months) *
              </label>
              <input
                id="proposedTermMonths"
                type="number"
                min="1"
                max="120"
                value={proposedTermMonths}
                onChange={(e) => setProposedTermMonths(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
              {fieldErrors.proposedTermMonths && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.proposedTermMonths}</p>
              )}
            </div>

            <div>
              <label htmlFor="proposedBillingFrequency" className="block text-sm font-medium text-slate-200">
                Billing frequency
              </label>
              <Select
                id="proposedBillingFrequency"
                value={proposedBillingFrequency}
                onChange={(e) => setProposedBillingFrequency(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
                <option value="one_time">One-time</option>
              </Select>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label htmlFor="intendedCancellationDate" className="block text-sm font-medium text-slate-200">
                Intended cancellation effective date *
              </label>
              <input
                id="intendedCancellationDate"
                type="date"
                value={intendedCancellationDate}
                onChange={(e) => setIntendedCancellationDate(e.target.value)}
                className="mt-1.5 w-full max-w-xs rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
              {fieldErrors.intendedCancellationDate && (
                <p className="mt-1 text-xs text-rose-400">
                  {fieldErrors.intendedCancellationDate}
                </p>
              )}
            </div>

            <label className="flex items-start gap-2.5 text-sm text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={noticeConfirmed}
                onChange={(e) => setNoticeConfirmed(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-700 bg-slate-950 text-indigo-500"
              />
              <span>
                I confirm vendor cancellation notice requirements ({contract.noticeDays} days before renewal) have been reviewed.
              </span>
            </label>
            {fieldErrors.noticeConfirmed && (
              <p className="text-xs text-rose-400">{fieldErrors.noticeConfirmed}</p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="reason" className="block text-sm font-medium text-slate-200">
            Business justification / reason *
          </label>
          <input
            id="reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              decision === "renew"
                ? "e.g., Core team usage grew 20%; negotiated flat rate"
                : "e.g., Consolidating onto single platform"
            }
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
          {fieldErrors.reason && (
            <p className="mt-1 text-xs text-rose-400">{fieldErrors.reason}</p>
          )}
        </div>

        <div>
          <label htmlFor="notes" className="block text-sm font-medium text-slate-200">
            Additional notes for Finance / Admin
          </label>
          <textarea
            id="notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <Link
            href="/renewals"
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200"
          >
            Cancel
          </Link>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleSubmit("save_draft")}
              disabled={submitting}
              className="rounded-lg border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-50"
            >
              Save Draft
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-500 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
            >
              {submitting
                ? "Submitting..."
                : isResubmit
                ? "Resubmit for Approval"
                : "Submit for Approval"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function ReviewInner() {
  const params = useParams();
  const searchParams = useSearchParams();
  const contractId = params?.contractId;
  const requestId = searchParams.get("requestId") || "";
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [contract, setContract] = useState(null);
  const [existingRequest, setExistingRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!session || !contractId) return undefined;
    let cancelled = false;

    Promise.all([
      getContractById(contractId),
      requestId ? getRenewalRequest(requestId) : Promise.resolve(null),
    ])
      .then(([contractRes, reqRes]) => {
        if (!cancelled) {
          setContract(contractRes.data.contract);
          setExistingRequest(reqRes?.data || null);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Unable to load contract for review");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session, contractId, requestId]);

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading review...</p>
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
      <div className="w-full space-y-6">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Link href="/renewals" className="hover:text-white">
            Renewal Center
          </Link>
          <span>/</span>
          <span className="text-slate-200">Renewal Decision Review</span>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-white">Renewal Decision Review</h1>
          <p className="mt-1 text-sm text-slate-400">
            Submitting creates a pending approval request; contract terms only update after explicit approval and completion.
          </p>
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
            Loading contract terms...
          </div>
        ) : error || !contract ? (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error || "Contract not found"}
          </div>
        ) : (
          <ReviewFormBody
            key={`${contract.id}-${existingRequest?.id || "new"}`}
            session={session}
            contract={contract}
            existingRequest={existingRequest}
          />
        )}
      </div>
    </AppShell>
  );
}

export default function RenewalReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
          <p className="text-sm">Loading...</p>
        </div>
      }
    >
      <ReviewInner />
    </Suspense>
  );
}
