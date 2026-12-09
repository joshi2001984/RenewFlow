"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import EmptyState from "@/components/shared/EmptyState";
import {
  formatDate,
  formatMoney,
  riskBadgeClasses,
  statusBadgeClasses,
} from "@/lib/formatters";
import { listRenewals } from "@/lib/renewalApi";
import { useAuthSession } from "@/lib/useAuthSession";

function buildMonthCells(year, month) {
  const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = [];
  for (let i = 0; i < firstDay; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
  return cells;
}

export default function RenewalsPage() {
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [view, setView] = useState("list"); // list | calendar | risk
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState({
    search: "",
    windowDays: "",
    riskLevel: "",
    decisionStatus: "",
  });
  const [data, setData] = useState({
    items: [],
    counts: { total: 0, high: 0, medium: 0, low: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const now = new Date();
  const [calMonth, setCalMonth] = useState({
    year: now.getUTCFullYear(),
    month: now.getUTCMonth(),
  });
  const [selectedEvent, setSelectedEvent] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;

    async function load() {
      try {
        const res = await listRenewals(query);
        if (!cancelled) {
          setData(res.data);
          setError("");
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load renewals");
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [session, query]);

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading Renewal Center...</p>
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

  const tz = session.organization?.timezone || "UTC";
  const monthLabel = new Date(
    Date.UTC(calMonth.year, calMonth.month, 1)
  ).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const cells = buildMonthCells(calMonth.year, calMonth.month);

  function eventsForDay(day) {
    if (!day) return [];
    const prefix = `${calMonth.year}-${String(calMonth.month + 1).padStart(
      2,
      "0"
    )}-${String(day).padStart(2, "0")}`;
    return data.items.filter(
      (item) => item.renewalDate && item.renewalDate.slice(0, 10) === prefix
    );
  }

  function shiftMonth(delta) {
    setCalMonth((prev) => {
      const d = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
    });
  }

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Renewal Center</h1>
            <p className="mt-1 text-sm text-slate-400">
              Monitor upcoming renewal dates, cancellation deadlines, risk levels, and review decisions.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-1 text-xs font-medium">
            {[
              { id: "list", label: "List View" },
              { id: "calendar", label: "Calendar View" },
              { id: "risk", label: "Risk View" },
            ].map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                className={`rounded-md px-3 py-1.5 transition ${
                  view === v.id
                    ? "bg-indigo-500 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filters */}
        <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-4">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search contract or vendor..."
            className="rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <select
            value={query.windowDays}
            onChange={(e) =>
              setQuery((p) => ({ ...p, windowDays: e.target.value }))
            }
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="">All Upcoming Windows</option>
            <option value="30">Next 30 Days</option>
            <option value="60">Next 60 Days</option>
            <option value="90">Next 90 Days</option>
            <option value="overdue">Overdue</option>
          </select>
          <select
            value={query.riskLevel}
            onChange={(e) =>
              setQuery((p) => ({ ...p, riskLevel: e.target.value }))
            }
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="">All Risk Levels ({data.counts.total})</option>
            <option value="high">High Risk ({data.counts.high})</option>
            <option value="medium">Medium Risk ({data.counts.medium})</option>
            <option value="low">Low Risk ({data.counts.low})</option>
          </select>
          <select
            value={query.decisionStatus}
            onChange={(e) =>
              setQuery((p) => ({ ...p, decisionStatus: e.target.value }))
            }
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="">All Decision Statuses</option>
            <option value="none">Not Reviewed</option>
            <option value="draft">Draft</option>
            <option value="pending">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="changes_requested">Changes Requested</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400">
            Loading renewal schedule...
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            title="No renewals match your filters"
            description="Recurring active contracts with a renewal date appear here automatically."
            action={
              <Link
                href="/contracts/new"
                className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
              >
                + Add Contract
              </Link>
            }
          />
        ) : view === "list" ? (
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Contract / Vendor</th>
                    <th className="px-4 py-3">Renewal Date</th>
                    <th className="px-4 py-3">Cancel Deadline</th>
                    <th className="px-4 py-3">Annual Value</th>
                    <th className="px-4 py-3">Risk</th>
                    <th className="px-4 py-3">Decision</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {data.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/contracts/${item.id}`}
                          className="font-semibold text-white hover:text-indigo-300"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-slate-400">
                          {item.vendorName} &bull; Owner: {item.ownerName}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="text-slate-200">{formatDate(item.renewalDate, tz)}</div>
                        <div className="text-slate-400">
                          {item.daysRemaining < 0
                            ? `${Math.abs(item.daysRemaining)}d overdue`
                            : `${item.daysRemaining}d left`}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-amber-300">
                        {formatDate(item.cancellationDeadline, tz)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-white">
                        {formatMoney(item.annualizedAmount, item.currency)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${riskBadgeClasses(
                            item.riskLevel
                          )}`}
                        >
                          {item.riskLevel} ({item.riskScore})
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {item.latestRequest ? (
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-medium ${statusBadgeClasses(
                              item.latestRequest.status === "pending"
                                ? "pending_renewal"
                                : item.latestRequest.status === "approved"
                                ? "active"
                                : item.latestRequest.status === "rejected"
                                ? "cancelled"
                                : "draft"
                            )}`}
                          >
                            {item.latestRequest.decision}: {item.latestRequest.status}
                          </span>
                        ) : (
                          <span className="text-slate-500">Not started</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right space-x-2.5 whitespace-nowrap text-xs">
                        {item.latestRequest &&
                        ["pending", "approved"].includes(item.latestRequest.status) ? (
                          <Link
                            href={`/approvals?requestId=${item.latestRequest.id}`}
                            className="font-semibold text-indigo-400 hover:text-indigo-300"
                          >
                            View Approval
                          </Link>
                        ) : (
                          <Link
                            href={
                              item.latestRequest &&
                              ["draft", "changes_requested"].includes(
                                item.latestRequest.status
                              )
                                ? `/renewals/${item.id}/review?requestId=${item.latestRequest.id}`
                                : `/renewals/${item.id}/review`
                            }
                            className="rounded-md bg-indigo-500/20 border border-indigo-500/40 px-2.5 py-1 font-semibold text-indigo-200 hover:bg-indigo-500/30"
                          >
                            Start Review
                          </Link>
                        )}
                        <Link
                          href={`/contracts/${item.id}`}
                          className="text-slate-300 hover:text-white"
                        >
                          Contract
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : view === "calendar" ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">{monthLabel}</h2>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="rounded border border-slate-700 px-3 py-1.5 text-slate-200 hover:border-slate-500"
                >
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth({
                      year: now.getUTCFullYear(),
                      month: now.getUTCMonth(),
                    })
                  }
                  className="rounded border border-slate-700 px-3 py-1.5 text-slate-200 hover:border-slate-500"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="rounded border border-slate-700 px-3 py-1.5 text-slate-200 hover:border-slate-500"
                >
                  Next
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-slate-400">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {cells.map((day, idx) => {
                const dayEvents = eventsForDay(day);
                return (
                  <div
                    key={idx}
                    className={`min-h-[92px] rounded-lg border p-2 text-xs ${
                      day
                        ? "border-slate-800 bg-slate-950/60"
                        : "border-transparent bg-transparent"
                    }`}
                  >
                    {day && (
                      <>
                        <div className="font-semibold text-slate-400">{day}</div>
                        <div className="mt-1 space-y-1">
                          {dayEvents.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => setSelectedEvent(ev)}
                              className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium ${riskBadgeClasses(
                                ev.riskLevel
                              )}`}
                            >
                              {ev.title}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { key: "high", title: "High Risk", badge: "high" },
              { key: "medium", title: "Medium Risk", badge: "medium" },
              { key: "low", title: "Low Risk", badge: "low" },
            ].map((group) => {
              const items = data.items.filter((i) => i.riskLevel === group.key);
              return (
                <div
                  key={group.key}
                  className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <h2 className="text-sm font-semibold text-white">{group.title}</h2>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${riskBadgeClasses(
                        group.badge
                      )}`}
                    >
                      {items.length}
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      No contracts in this group.
                    </p>
                  ) : (
                    items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <Link
                              href={`/contracts/${item.id}`}
                              className="font-semibold text-white hover:text-indigo-300"
                            >
                              {item.title}
                            </Link>
                            <p className="text-slate-400">{item.vendorName}</p>
                          </div>
                          <span className="font-mono text-slate-300">{item.riskScore}</span>
                        </div>
                        {item.riskReasons?.length > 0 && (
                          <ul className="list-disc pl-4 text-slate-400 space-y-0.5">
                            {item.riskReasons.slice(0, 2).map((r) => (
                              <li key={r}>{r}</li>
                            ))}
                          </ul>
                        )}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-slate-400">
                            Renews {formatDate(item.renewalDate, tz)}
                          </span>
                          <Link
                            href={`/renewals/${item.id}/review`}
                            className="font-semibold text-indigo-400 hover:underline"
                          >
                            Review &rarr;
                          </Link>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Calendar Detail Drawer */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="w-full max-w-md bg-slate-900 border-l border-slate-800 p-6 space-y-4 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-lg font-semibold text-white">{selectedEvent.title}</h2>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-400">Vendor</dt>
                <dd className="text-white">{selectedEvent.vendorName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Renewal Date</dt>
                <dd className="text-white">{formatDate(selectedEvent.renewalDate, tz)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Cancel Deadline</dt>
                <dd className="text-amber-300">
                  {formatDate(selectedEvent.cancellationDeadline, tz)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Annualized Spend</dt>
                <dd className="text-white">
                  {formatMoney(selectedEvent.annualizedAmount, selectedEvent.currency)}
                </dd>
              </div>
            </dl>
            <div className="flex items-center gap-3 pt-4 border-t border-slate-800">
              <Link
                href={`/renewals/${selectedEvent.id}/review`}
                className="flex-1 rounded-lg bg-indigo-500 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-400"
              >
                Start Review
              </Link>
              <Link
                href={`/contracts/${selectedEvent.id}`}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200"
              >
                Contract
              </Link>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
