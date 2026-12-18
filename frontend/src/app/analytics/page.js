"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import { AppPageSkeleton, KpiCardsSkeleton, SkeletonLine } from "@/components/shared/Skeleton";
import Select from "@/components/ui/Select";
import {
  downloadAnalyticsCsv,
  getRenewalAnalytics,
  getSpendAnalytics,
} from "@/lib/analyticsApi";
import { getContractMeta } from "@/lib/contractApi";
import { formatDate, formatMoney, formatRiskLabel, riskBadgeClasses } from "@/lib/formatters";
import { useAuthSession } from "@/lib/useAuthSession";

export default function AnalyticsPage() {
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [filters, setFilters] = useState({
    startDate: "",
    endDate: "",
    departmentId: "",
    vendorId: "",
    category: "",
  });
  const [meta, setMeta] = useState({ vendors: [], departments: [] });
  const [spendData, setSpendData] = useState(null);
  const [renewalData, setRenewalData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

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

    Promise.all([getSpendAnalytics(filters), getRenewalAnalytics(filters)])
      .then(([spendRes, renRes]) => {
        if (!cancelled) {
          setSpendData(spendRes.data);
          setRenewalData(renRes.data);
          setError("");
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Unable to load analytics");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session, filters]);

  async function handleExport() {
    setExporting(true);
    setError("");
    try {
      await downloadAnalyticsCsv(filters);
    } catch (err) {
      setError(err.message || "Failed to export CSV");
    } finally {
      setExporting(false);
    }
  }

  function handleReset() {
    setFilters({
      startDate: "",
      endDate: "",
      departmentId: "",
      vendorId: "",
      category: "",
    });
  }

  if (sessionLoading) {
    return <AppPageSkeleton kpis={3} rows={4} />;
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

  const currency = spendData?.currency || session.organization?.currency || "USD";
  const tz = spendData?.timezone || session.organization?.timezone || "UTC";
  const totals = spendData?.totals || {
    contractsCount: 0,
    recurringAnnualSpend: 0,
    oneTimeSpend: 0,
  };
  const maxCategory = Math.max(
    1,
    ...(spendData?.byCategory || []).map((c) => c.annualizedAmount || 0)
  );
  const maxVendor = Math.max(
    1,
    ...(spendData?.byVendor || []).map((v) => v.annualizedAmount || 0)
  );
  const maxForecast = Math.max(
    1,
    ...(renewalData?.forecast12Months || []).map((m) => m.annualizedAmount || 0)
  );

  return (
    <AppShell session={session}>
      <div className="w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Spend &amp; Renewal Analytics</h1>
            <p className="mt-1 text-sm text-slate-400">
              Analyze recurring annualized spend across categories, vendors, departments, and upcoming renewal waves.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting || totals.contractsCount === 0}
              className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-40"
            >
              {exporting ? "Exporting..." : "Export Filtered CSV"}
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="rf-card grid gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Renewal From</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
              className="rf-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Renewal To</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
              className="rf-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Department</label>
            <Select
              value={filters.departmentId}
              onChange={(e) =>
                setFilters((p) => ({ ...p, departmentId: e.target.value }))
              }
              className="w-full px-3 py-1.5 text-xs"
            >
              <option value="">All Departments</option>
              {meta.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Vendor</label>
            <Select
              value={filters.vendorId}
              onChange={(e) => setFilters((p) => ({ ...p, vendorId: e.target.value }))}
              className="w-full px-3 py-1.5 text-xs"
            >
              <option value="">All Vendors</option>
              {meta.vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Category</label>
            <input
              type="text"
              value={filters.category}
              onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
              placeholder="All categories"
              className="rf-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs text-white placeholder-slate-500"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {spendData?.currencyNormalization?.hasMixedCurrencies && (
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-200 space-y-1.5">
            <p>
              Totals and charts are normalized into your workspace currency (<strong>{currency}</strong>) across{" "}
              <strong>{spendData.currencyNormalization.sourceCurrencies.join(", ")}</strong> contracts.
            </p>
            <div className="flex flex-wrap gap-3 text-[11px] text-slate-300">
              {spendData.currencyNormalization.byCurrency.map((item) => (
                <span key={item.currency} className="rounded-md bg-slate-950/60 px-2 py-1 border border-slate-800">
                  {item.currency} ({item.contractsCount}):{" "}
                  <strong>{formatMoney(item.recurringAnnualSpend, item.currency)}</strong>/yr{" "}
                  &rarr; {formatMoney(item.normalizedAnnualSpend, currency)}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* KPIs */}
        {loading ? (
          <KpiCardsSkeleton count={3} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Filtered Contracts
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2" />
                  </svg>
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {totals.contractsCount}
              </p>
            </div>
            <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Recurring Annual Spend
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 15l4-4 3 3 5-6" />
                  </svg>
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-indigo-300">
                {formatMoney(totals.recurringAnnualSpend, currency)}
              </p>
            </div>
            <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  One-Time Fees (Separate)
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
                    <rect x="2" y="6" width="20" height="12" rx="2" />
                    <circle cx="12" cy="12" r="2" />
                  </svg>
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-200">
                {formatMoney(totals.oneTimeSpend, currency)}
              </p>
            </div>
          </div>
        )}

        {/* Breakdown Charts */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-base font-semibold text-white">Spend by Category</h2>
            <div className="mt-4 space-y-3.5">
              {loading ? (
                <>
                  <SkeletonLine className="h-5 w-full" />
                  <SkeletonLine className="h-5 w-5/6" />
                  <SkeletonLine className="h-5 w-2/3" />
                </>
              ) : !spendData?.byCategory?.length ? (
                <p className="text-sm text-slate-400">No matching spend data.</p>
              ) : (
                spendData.byCategory.map((c) => {
                  const sharePct =
                    totals.recurringAnnualSpend > 0
                      ? Math.round((c.annualizedAmount / totals.recurringAnnualSpend) * 100)
                      : 0;
                  return (
                    <div key={c.name} className="group">
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="font-medium text-slate-200">
                          {c.name} ({c.count})
                        </span>
                        <span className="text-slate-300 tabular-nums">
                          <span className="text-slate-400 mr-1.5">{sharePct}%</span>
                          &bull; {formatMoney(c.annualizedAmount, currency)}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-indigo-400 transition-all duration-300"
                          style={{
                            width: `${Math.max(
                              5,
                              Math.round((c.annualizedAmount / maxCategory) * 100)
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-base font-semibold text-white">Top Vendors by Spend</h2>
            <div className="mt-4 space-y-3.5">
              {loading ? (
                <>
                  <SkeletonLine className="h-5 w-full" />
                  <SkeletonLine className="h-5 w-5/6" />
                  <SkeletonLine className="h-5 w-2/3" />
                </>
              ) : !spendData?.byVendor?.length ? (
                <p className="text-sm text-slate-400">No matching vendor spend.</p>
              ) : (
                spendData.byVendor.map((v) => {
                  const sharePct =
                    totals.recurringAnnualSpend > 0
                      ? Math.round((v.annualizedAmount / totals.recurringAnnualSpend) * 100)
                      : 0;
                  return (
                    <div key={v.id} className="group">
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="font-medium text-slate-200">
                          {v.name} ({v.count})
                        </span>
                        <span className="text-slate-300 tabular-nums">
                          <span className="text-slate-400 mr-1.5">{sharePct}%</span>
                          &bull; {formatMoney(v.annualizedAmount, currency)}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                          style={{
                            width: `${Math.max(
                              5,
                              Math.round((v.annualizedAmount / maxVendor) * 100)
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Department Spend & 12-Month Forecast */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-base font-semibold text-white">Spend by Department</h2>
            <div className="mt-4 space-y-3">
              {!spendData?.byDepartment?.length ? (
                <p className="text-sm text-slate-400">No department spend yet.</p>
              ) : (
                spendData.byDepartment.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                  >
                    <span className="text-slate-200">
                      {d.name} ({d.count})
                    </span>
                    <span className="font-semibold text-white tabular-nums">
                      {formatMoney(d.annualizedAmount, currency)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-2 rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-base font-semibold text-white">
              12-Month Renewal Forecast
            </h2>
            <div className="mt-8 grid grid-cols-12 gap-2 items-end h-44">
              {(renewalData?.forecast12Months || []).map((m) => {
                const heightPct = m.annualizedAmount
                  ? Math.max(14, Math.round((m.annualizedAmount / maxForecast) * 100))
                  : m.count > 0
                  ? 16
                  : 5;
                return (
                  <div
                    key={m.key}
                    className="relative group flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[10px] font-medium text-white shadow-lg opacity-0 transition-opacity group-hover:opacity-100">
                      {m.label}: {m.count} &bull; {formatMoney(m.annualizedAmount, currency)}
                    </div>
                    <span className="text-[10px] font-medium text-slate-400 group-hover:text-indigo-300 transition-colors">
                      {m.count}
                    </span>
                    <div className="w-full flex-1 flex items-end rounded-md bg-slate-950/40 p-0.5">
                      <div
                        className="w-full rounded bg-gradient-to-t from-indigo-600 to-indigo-400 group-hover:from-indigo-500 group-hover:to-indigo-300 transition-all duration-300"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 truncate w-full text-center">
                      {m.label.split(" ")[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Filtered Records Table */}
        <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-base font-semibold text-white mb-4">
            Filtered Contracts ({renewalData?.items?.length || 0})
          </h2>
          {!renewalData?.items?.length ? (
            <p className="text-sm text-slate-400">No contracts match these filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400 uppercase">
                  <tr>
                    <th className="py-2 pr-3">Contract</th>
                    <th className="py-2 pr-3">Vendor</th>
                    <th className="py-2 pr-3">Department</th>
                    <th className="py-2 pr-3">Annual Spend</th>
                    <th className="py-2 pr-3">Renewal</th>
                    <th className="py-2">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {renewalData.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-800/35 transition-colors">
                      <td className="py-2.5 pr-3 font-semibold text-white">
                        <Link href={`/contracts/${item.id}`} className="hover:text-indigo-300">
                          {item.title}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">{item.vendorName}</td>
                      <td className="py-2.5 pr-3 text-slate-400">{item.departmentName}</td>
                      <td className="py-2.5 pr-3 text-slate-200">
                        {formatMoney(item.annualizedAmount, item.currency)}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {formatDate(item.renewalDate, tz)}
                      </td>
                      <td className="py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] ${riskBadgeClasses(item.riskLevel)}`}>
                          {formatRiskLabel(item.riskLevel)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
