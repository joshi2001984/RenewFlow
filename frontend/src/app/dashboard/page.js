"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import {
  AppPageSkeleton,
  KpiCardsSkeleton,
  ListSkeleton,
  TableSkeleton,
} from "@/components/shared/Skeleton";
import { getDashboardSummary } from "@/lib/analyticsApi";
import {
  formatAuditAction,
  formatDate,
  formatDateTime,
  formatMoney,
  formatRiskLabel,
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
    return <AppPageSkeleton kpis={4} rows={4} />;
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
      <div className="w-full space-y-6">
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
              className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              Workspace Setup
            </Link>
            <Link
              href="/vendors"
              className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              Add Vendor
            </Link>
            <Link
              href="/contracts/new"
              className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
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
        {loadingSummary ? (
          <KpiCardsSkeleton count={4} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/contracts?status=active"
              className="group rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5 hover:-translate-y-0.5 hover:border-indigo-500/50 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Active Contracts
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 3v5h5" />
                  </svg>
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {kpis.activeContractsCount}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {kpis.draftContractsCount} drafts saved
              </p>
            </Link>

            <Link
              href="/contracts?renewalWindow=30"
              className="group rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5 hover:-translate-y-0.5 hover:border-amber-500/50 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Upcoming Renewals (30d)
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" />
                  </svg>
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-300">
                {kpis.upcomingRenewals30Count}
              </p>
              <p className="mt-1 text-xs text-slate-400">Next 30 days</p>
            </Link>

            <Link
              href="/contracts?status=active"
              className="group rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5 hover:-translate-y-0.5 hover:border-emerald-500/50 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Annual Recurring Spend
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 15l4-4 3 3 5-6" />
                  </svg>
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-indigo-300">
                {formatMoney(kpis.totalAnnualizedSpend, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                One-time: {formatMoney(kpis.oneTimeSpendTotal, currency)}
              </p>
            </Link>

            <Link
              href="/contracts?riskLevel=high"
              className="group rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5 hover:-translate-y-0.5 hover:border-rose-500/50 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  High Risk Contracts
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                  </svg>
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-rose-300">
                {kpis.highRiskCount}
              </p>
              <p className="mt-1 text-xs text-slate-400">Needs immediate review</p>
            </Link>
          </div>
        )}

        {/* Charts Row */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Renewal Forecast (Next 6 Months)
              </h2>
              <Link href="/contracts" className="text-xs font-medium text-indigo-400 hover:underline">
                View all
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-6 gap-3 items-end h-44">
              {(summary?.renewalsByMonth || []).map((m) => {
                const heightPct = m.annualizedAmount
                  ? Math.max(14, Math.round((m.annualizedAmount / maxMonthSpend) * 100))
                  : m.count > 0
                  ? 16
                  : 5;
                return (
                  <Link
                    key={m.key}
                    href="/contracts?status=active"
                    className="relative flex flex-col items-center gap-2 group h-full justify-end"
                  >
                    <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[10px] font-medium text-white shadow-lg opacity-0 transition-opacity group-hover:opacity-100">
                      {m.count} &bull; {formatMoney(m.annualizedAmount, currency)}
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 group-hover:text-indigo-300 transition-colors">
                      {m.count}
                    </span>
                    <div className="w-full max-w-[38px] flex-1 flex items-end rounded-lg bg-slate-950/50 p-0.5">
                      <div
                        className="w-full rounded-md bg-gradient-to-t from-indigo-600 to-indigo-400 group-hover:from-indigo-500 group-hover:to-indigo-300 transition-all duration-300"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-400">{m.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Annual Spend by Category
              </h2>
              <Link href="/contracts?status=active" className="text-xs font-medium text-indigo-400 hover:underline">
                Filter contracts
              </Link>
            </div>
            {!summary || summary.spendByCategory.length === 0 ? (
              <p className="mt-8 text-center text-sm text-slate-400">
                Add active recurring contracts to see your category spend breakdown.
              </p>
            ) : (
              <div className="mt-5 space-y-3.5">
                {summary.spendByCategory.map((cat) => {
                  const pct = Math.max(
                    6,
                    Math.round((cat.annualizedAmount / maxCategorySpend) * 100)
                  );
                  const sharePct =
                    kpis.totalAnnualizedSpend > 0
                      ? Math.round((cat.annualizedAmount / kpis.totalAnnualizedSpend) * 100)
                      : 0;
                  return (
                    <Link
                      key={cat.category}
                      href={`/contracts?category=${encodeURIComponent(cat.category)}`}
                      className="block group"
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium text-slate-200 group-hover:text-indigo-300 transition-colors">
                          {cat.category} ({cat.count})
                        </span>
                        <span className="text-slate-300 tabular-nums">
                          <span className="text-slate-400 mr-1.5">{sharePct}%</span>
                          &bull; {formatMoney(cat.annualizedAmount, currency)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-indigo-400 group-hover:from-indigo-400 group-hover:to-sky-400 transition-all duration-300"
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

        {/* Upcoming Renewals & Recent Activity (Stacked One by One) */}
        <div className="space-y-6">
          <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Upcoming Renewals</h2>
              <Link href="/contracts?status=active" className="text-xs text-indigo-400 hover:underline">
                View all contracts
              </Link>
            </div>
            {loadingSummary ? (
              <div className="mt-4">
                <TableSkeleton rows={3} cols={4} />
              </div>
            ) : !summary || summary.upcomingRenewals.length === 0 ? (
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
                      <tr key={item.id} className="hover:bg-slate-800/35 transition-colors">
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
                            {formatRiskLabel(item.riskLevel)}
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

          <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-base font-semibold text-white">Recent Activity</h2>
            {loadingSummary ? (
              <div className="mt-4">
                <ListSkeleton items={3} />
              </div>
            ) : !summary || summary.recentActivity.length === 0 ? (
              <p className="mt-6 text-sm text-slate-400">
                No audit events recorded yet.
              </p>
            ) : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {summary.recentActivity.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs"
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
