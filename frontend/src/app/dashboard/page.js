"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import { getDashboardSummary } from "@/lib/analyticsApi";
import {
  formatAuditAction,
  formatDate,
  formatDateTime,
  formatMoney,
  riskBadgeClasses,
} from "@/lib/formatters";
import { useAuthSession } from "@/lib/useAuthSession";

export default function DashboardPage() {
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");
  const [loadingSummary, setLoadingSummary] = useState(true);

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;

    getDashboardSummary()
      .then((res) => {
        if (!cancelled) {
          setSummary(res.data);
          setSummaryError("");
          setLoadingSummary(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSummaryError(err.message || "Unable to load dashboard analytics");
          setLoadingSummary(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session]);

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading your workspace...</p>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
        <div className="max-w-md rounded-xl border border-rose-500/30 bg-slate-900 p-6 text-center">
          <h1 className="text-lg font-semibold text-white">Unable to reach RenewFlow API</h1>
          <p className="mt-2 text-sm text-rose-300">{sessionError}</p>
          <button
            type="button"
            onClick={reload}
            className="mt-4 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const kpis = summary?.kpis || {
    activeContractsCount: 0,
    draftContractsCount: 0,
    upcomingRenewals30Count: 0,
    highRiskCount: 0,
    totalAnnualizedSpend: 0,
    oneTimeSpendTotal: 0,
  };
  const currency = summary?.currency || session.organization.currency || "USD";
  const tz = summary?.timezone || session.organization.timezone || "UTC";
  const maxMonthSpend = Math.max(
    1,
    ...(summary?.renewalsByMonth || []).map((m) => m.annualizedAmount || 0)
  );
  const maxCategorySpend = Math.max(
    1,
    ...(summary?.spendByCategory || []).map((c) => c.annualizedAmount || 0)
  );

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Welcome, {session.user.name}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {session.organization.name} &bull; Role:{" "}
              <span className="text-indigo-300">{session.role}</span> &bull;{" "}
              {currency} &bull; {tz}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/onboarding"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              Workspace Setup
            </Link>
            <Link
              href="/vendors"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              Add Vendor
            </Link>
            <Link
              href="/contracts/new"
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              + Add Contract
            </Link>
          </div>
        </div>

        {summaryError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {summaryError}
          </div>
        )}

        {summary?.currencyNormalization?.hasMixedCurrencies && (
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              Spend totals are normalized to <strong>{currency}</strong> using baseline FX rates across contracts in{" "}
              <strong>{summary.currencyNormalization.sourceCurrencies.join(", ")}</strong>.
            </span>
            <Link href="/analytics" className="font-semibold text-indigo-300 hover:underline">
              View breakdown &rarr;
            </Link>
          </div>
        )}

        {/* Clickable KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/contracts?status=active"
            className="rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-indigo-500/50 transition"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Active Contracts
            </p>
            <p className="mt-2 text-2xl font-bold text-white">
              {loadingSummary ? "—" : kpis.activeContractsCount}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {kpis.draftContractsCount} drafts saved
            </p>
          </Link>

          <Link
            href="/contracts?renewalWindow=30"
            className="rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-indigo-500/50 transition"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Upcoming Renewals (30d)
            </p>
            <p className="mt-2 text-2xl font-bold text-amber-300">
              {loadingSummary ? "—" : kpis.upcomingRenewals30Count}
            </p>
            <p className="mt-1 text-xs text-slate-400">Next 30 days</p>
          </Link>

          <Link
            href="/contracts?status=active"
            className="rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-indigo-500/50 transition"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Annual Recurring Spend
            </p>
            <p className="mt-2 text-2xl font-bold text-indigo-300">
              {loadingSummary ? "—" : formatMoney(kpis.totalAnnualizedSpend, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              One-time: {formatMoney(kpis.oneTimeSpendTotal, currency)}
            </p>
          </Link>

          <Link
            href="/contracts?riskLevel=high"
            className="rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-rose-500/50 transition"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              High Risk Contracts
            </p>
            <p className="mt-2 text-2xl font-bold text-rose-300">
              {loadingSummary ? "—" : kpis.highRiskCount}
            </p>
            <p className="mt-1 text-xs text-slate-400">Needs immediate review</p>
          </Link>
        </div>

        {/* Charts Row */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Renewal Forecast (Next 6 Months)
              </h2>
              <Link href="/contracts" className="text-xs text-indigo-400 hover:underline">
                View all
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-6 gap-3 items-end h-44">
              {(summary?.renewalsByMonth || []).map((m) => {
                const heightPct = m.annualizedAmount
                  ? Math.max(12, Math.round((m.annualizedAmount / maxMonthSpend) * 100))
                  : m.count > 0
                  ? 16
                  : 4;
                return (
                  <Link
                    key={m.key}
                    href="/contracts?status=active"
                    className="flex flex-col items-center gap-2 group h-full justify-end"
                    title={`${m.label}: ${m.count} contracts (${formatMoney(
                      m.annualizedAmount,
                      currency
                    )})`}
                  >
                    <span className="text-[11px] text-slate-400">{m.count}</span>
                    <div className="w-full max-w-[36px] flex-1 flex items-end">
                      <div
                        className="w-full rounded-t-md bg-indigo-500/80 group-hover:bg-indigo-400 transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-400">{m.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Annual Spend by Category
              </h2>
              <Link href="/contracts?status=active" className="text-xs text-indigo-400 hover:underline">
                Filter contracts
              </Link>
            </div>
            {!summary || summary.spendByCategory.length === 0 ? (
              <p className="mt-8 text-center text-sm text-slate-400">
                Add active recurring contracts to see your category spend breakdown.
              </p>
            ) : (
              <div className="mt-5 space-y-3">
                {summary.spendByCategory.map((cat) => {
                  const pct = Math.max(
                    6,
                    Math.round((cat.annualizedAmount / maxCategorySpend) * 100)
                  );
                  return (
                    <Link
                      key={cat.category}
                      href={`/contracts?category=${encodeURIComponent(cat.category)}`}
                      className="block group"
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-slate-200 group-hover:text-indigo-300">
                          {cat.category} ({cat.count})
                        </span>
                        <span className="text-slate-300">
                          {formatMoney(cat.annualizedAmount, currency)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-500 group-hover:bg-indigo-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Renewals & Recent Activity */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Upcoming Renewals</h2>
              <Link href="/contracts?status=active" className="text-xs text-indigo-400 hover:underline">
                View all contracts
              </Link>
            </div>
            {!summary || summary.upcomingRenewals.length === 0 ? (
              <p className="mt-6 text-sm text-slate-400">
                No upcoming renewals scheduled yet.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400 uppercase">
                    <tr>
                      <th className="py-2 pr-3">Contract</th>
                      <th className="py-2 pr-3">Renewal Date</th>
                      <th className="py-2 pr-3">Notice Deadline</th>
                      <th className="py-2 pr-3">Annual Value</th>
                      <th className="py-2 pr-3">Risk</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {summary.upcomingRenewals.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-white">{item.title}</div>
                          <div className="text-slate-400">{item.vendorName}</div>
                        </td>
                        <td className="py-3 pr-3 text-slate-200">
                          {formatDate(item.renewalDate, tz)}
                        </td>
                        <td className="py-3 pr-3 text-amber-300">
                          {formatDate(item.cancellationDeadline, tz)}
                        </td>
                        <td className="py-3 pr-3 text-slate-200">
                          {formatMoney(item.annualizedAmount, item.currency)}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] ${riskBadgeClasses(
                              item.riskLevel
                            )}`}
                          >
                            {item.riskLevel}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            href={`/contracts/${item.id}`}
                            className="font-medium text-indigo-400 hover:underline"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-base font-semibold text-white">Recent Activity</h2>
            {!summary || summary.recentActivity.length === 0 ? (
              <p className="mt-6 text-sm text-slate-400">
                No audit events recorded yet.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {summary.recentActivity.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-indigo-300">
                        {formatAuditAction(log.action)}
                      </span>
                      <span className="text-slate-500">
                        {formatDateTime(log.createdAt, tz)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-slate-400">
                      <span>By {log.actorName}</span>
                      {log.entityType === "contract" &&
                        log.action !== "contract.deleted_draft" && (
                          <Link
                            href={`/contracts/${log.entityId}`}
                            className="text-indigo-400 hover:underline"
                          >
                            Open &rarr;
                          </Link>
                        )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
