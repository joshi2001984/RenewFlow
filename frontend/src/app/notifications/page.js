"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import EmptyState from "@/components/shared/EmptyState";
import Select from "@/components/ui/Select";
import { AppPageSkeleton, ListSkeleton } from "@/components/shared/Skeleton";
import {
  formatDateTime,
  formatNotificationCategory,
  formatReminderType,
  formatStatusLabel,
  statusBadgeClasses,
} from "@/lib/formatters";
import {
  deleteNotification,
  listNotifications,
  listReminderJobs,
  markAllNotificationsRead,
  markNotificationRead,
  runReminderCycleNow,
} from "@/lib/notificationApi";
import { useAuthSession } from "@/lib/useAuthSession";

const FILTER_TABS = [
  { id: "all", label: "All", unreadOnly: false },
  { id: "unread", label: "Unread", unreadOnly: true },
  { id: "renewals", label: "Renewals", unreadOnly: false },
  { id: "approvals", label: "Approvals", unreadOnly: false },
  { id: "contracts", label: "Contracts", unreadOnly: false },
  { id: "security", label: "Security", unreadOnly: false },
];

const REMINDER_SHORT_LABELS = {
  renewal_90d: "90d",
  renewal_60d: "60d",
  renewal_30d: "30d",
  renewal_custom: "Custom",
  cancellation_urgent: "Urgent",
};

function jobStatusBadgeTone(status) {
  switch (status) {
    case "sent":
      return statusBadgeClasses("active");
    case "pending":
      return statusBadgeClasses("pending_renewal");
    case "failed":
      return statusBadgeClasses("cancelled");
    case "skipped":
    default:
      return statusBadgeClasses("archived");
  }
}

function groupReminderJobs(jobs) {
  const groups = new Map();
  for (const job of jobs) {
    const timestamp = job.sentAt || job.scheduledFor || "";
    const minuteBucket = timestamp ? new Date(timestamp).toISOString().slice(0, 16) : "";
    const key = `${job.contractId || job.id}:${job.recipientEmail || "member"}:${minuteBucket}`;
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(job);
    } else {
      groups.set(key, {
        key,
        contractId: job.contractId,
        contractTitle: job.contractTitle || "Contract",
        recipientEmail: job.recipientEmail || "Member",
        timestamp,
        hasSent: Boolean(job.sentAt),
        items: [job],
      });
    }
  }
  return Array.from(groups.values());
}

export default function NotificationsPage() {
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [activeTab, setActiveTab] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [data, setData] = useState({
    items: [],
    unreadCount: 0,
    pagination: { page: 1, limit: 15, total: 0, totalPages: 1 },
  });
  const [jobsData, setJobsData] = useState({
    items: [],
    summary: { sentCount: 0, pendingCount: 0, failedCount: 0 },
    pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
  });
  const [showJobs, setShowJobs] = useState(false);
  const [jobsView, setJobsView] = useState("grouped");
  const [jobsStatus, setJobsStatus] = useState("all");
  const [jobsPage, setJobsPage] = useState(1);
  const [jobsLimit, setJobsLimit] = useState(10);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [runningReminders, setRunningReminders] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;

    const current = FILTER_TABS.find((t) => t.id === activeTab) || FILTER_TABS[0];
    const category = current.id === "unread" ? "all" : current.id;

    listNotifications({
      category,
      unreadOnly: current.unreadOnly,
      page,
      limit,
    })
      .then((res) => {
        if (!cancelled) {
          setData(res.data);
          setError("");
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Unable to load notifications");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session, activeTab, page, limit, refreshToken]);

  useEffect(() => {
    if (!session || !showJobs) return undefined;
    let cancelled = false;

    listReminderJobs({
      status: jobsStatus,
      page: jobsPage,
      limit: jobsLimit,
    })
      .then((res) => {
        if (!cancelled) {
          setJobsData(
            res.data || {
              items: [],
              summary: { sentCount: 0, pendingCount: 0, failedCount: 0 },
              pagination: { page: jobsPage, limit: jobsLimit, total: 0, totalPages: 1 },
            }
          );
          setJobsLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Unable to load reminder jobs");
          setJobsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session, showJobs, jobsStatus, jobsPage, jobsLimit, refreshToken]);

  async function handleMarkRead(id) {
    try {
      await markNotificationRead(id);
      setRefreshToken((t) => t + 1);
      window.dispatchEvent(new Event("renewflow:notifications-updated"));
    } catch (err) {
      setError(err.message || "Unable to mark notification read");
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead();
      setRefreshToken((t) => t + 1);
      window.dispatchEvent(new Event("renewflow:notifications-updated"));
    } catch (err) {
      setError(err.message || "Unable to mark all read");
    }
  }

  async function handleDelete(id) {
    try {
      await deleteNotification(id);
      if (data.items.length === 1 && page > 1) {
        setLoading(true);
        setPage((p) => Math.max(1, p - 1));
      } else {
        setRefreshToken((t) => t + 1);
      }
      window.dispatchEvent(new Event("renewflow:notifications-updated"));
    } catch (err) {
      setError(err.message || "Unable to delete notification");
    }
  }

  async function handleRunReminders() {
    setRunningReminders(true);
    setStatusMessage("");
    setError("");
    if (showJobs) setJobsLoading(true);
    try {
      const res = await runReminderCycleNow();
      const d = res.data;
      setStatusMessage(
        `Reminder check complete: ${d.scheduledCount} queued, ${d.sentCount} sent, ${d.failedCount} failed.`
      );
      setRefreshToken((t) => t + 1);
      window.dispatchEvent(new Event("renewflow:notifications-updated"));
    } catch (err) {
      setError(err.message || "Unable to run reminder worker");
      if (showJobs) setJobsLoading(false);
    } finally {
      setRunningReminders(false);
    }
  }

  function handleToggleJobs() {
    const next = !showJobs;
    if (next) setJobsLoading(true);
    setShowJobs(next);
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

  const tz = session.organization?.timezone || "UTC";
  const isAdmin = session.role === "Admin";
  const isManager = session.role === "Admin" || session.role === "Finance";

  const pagination = data.pagination || {
    page,
    limit,
    total: data.items?.length || 0,
    totalPages: 1,
  };

  return (
    <AppShell session={session}>
      <div className="w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Notifications</h1>
            <p className="mt-1 text-sm text-slate-400">
              {data.unreadCount} unread notifications across renewals, approvals, contracts, and
              security alerts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {isManager && (
              <button
                type="button"
                onClick={handleToggleJobs}
                className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
              >
                {showJobs ? "Hide Email History" : "Email Reminder History"}
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={handleRunReminders}
                disabled={runningReminders}
                className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20 disabled:opacity-50"
              >
                {runningReminders ? "Running..." : "Run Reminder Check Now"}
              </button>
            )}
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={data.unreadCount === 0}
              className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-40"
            >
              Mark All Read
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
          {FILTER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setPage(1);
                setLoading(true);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                activeTab === t.id
                  ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {statusMessage && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            {statusMessage}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {showJobs && (() => {
          const jobs = jobsData.items || [];
          const {
            sentCount = 0,
            pendingCount = 0,
            failedCount = 0,
          } = jobsData.summary || {};
          const jobsPagination = jobsData.pagination || {
            page: jobsPage,
            limit: jobsLimit,
            total: jobs.length,
            totalPages: 1,
          };
          const groupedJobs = groupReminderJobs(jobs);

          return (
            <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Email Reminder Delivery History
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Automated emails send immediately when a due contract is saved and periodically
                    in the background without duplicates.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className={`rounded-full px-2.5 py-0.5 font-medium ${statusBadgeClasses("active")}`}>
                    {sentCount} Sent
                  </span>
                  {pendingCount > 0 && (
                    <span className={`rounded-full px-2.5 py-0.5 font-medium ${statusBadgeClasses("pending_renewal")}`}>
                      {pendingCount} Pending
                    </span>
                  )}
                  {failedCount > 0 && (
                    <span className={`rounded-full px-2.5 py-0.5 font-medium ${statusBadgeClasses("cancelled")}`}>
                      {failedCount} Failed
                    </span>
                  )}
                  <Select
                    value={jobsStatus}
                    onChange={(e) => {
                      setJobsStatus(e.target.value);
                      setJobsPage(1);
                      setJobsLoading(true);
                    }}
                    className="w-32 px-2.5 py-1 text-xs text-slate-200"
                  >
                    <option value="all">All statuses</option>
                    <option value="sent">Sent</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                  </Select>
                  {jobs.length > 0 && (
                    <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-0.5 ml-1">
                      <button
                        type="button"
                        onClick={() => setJobsView("grouped")}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                          jobsView === "grouped"
                            ? "bg-indigo-500 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Grouped
                      </button>
                      <button
                        type="button"
                        onClick={() => setJobsView("detailed")}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                          jobsView === "detailed"
                            ? "bg-indigo-500 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Detailed
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {jobsLoading ? (
                <ListSkeleton items={3} />
              ) : jobs.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No automated email reminders match this filter yet.
                </p>
              ) : jobsView === "grouped" ? (
                <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60">
                  {groupedJobs.map((grp) => (
                    <li
                      key={grp.key}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {grp.contractId ? (
                            <Link
                              href={`/contracts/${grp.contractId}`}
                              className="font-semibold text-white hover:text-indigo-300 transition-colors"
                            >
                              {grp.contractTitle}
                            </Link>
                          ) : (
                            <span className="font-semibold text-white">{grp.contractTitle}</span>
                          )}
                          <span className="text-slate-400">&bull; {grp.recipientEmail}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {grp.items.map((item) => (
                            <span
                              key={item.id}
                              title={`${formatReminderType(item.reminderType)} (${formatStatusLabel(item.status)})`}
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${jobStatusBadgeTone(
                                item.status
                              )}`}
                            >
                              <span>{REMINDER_SHORT_LABELS[item.reminderType] || formatReminderType(item.reminderType)}</span>
                              <span>&bull; {formatStatusLabel(item.status)}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="text-right text-slate-400 shrink-0">
                        <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                          {grp.hasSent ? "Delivered" : "Scheduled"}
                        </span>
                        <span className="text-slate-300">
                          {formatDateTime(grp.timestamp, tz)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400 uppercase">
                      <tr>
                        <th className="py-2 pr-3">Contract</th>
                        <th className="py-2 pr-3">Reminder Milestone</th>
                        <th className="py-2 pr-3">Recipient</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {jobs.map((j) => (
                        <tr key={j.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-2.5 pr-3 font-medium">
                            {j.contractId ? (
                              <Link
                                href={`/contracts/${j.contractId}`}
                                className="text-white hover:text-indigo-300"
                              >
                                {j.contractTitle || j.contractId}
                              </Link>
                            ) : (
                              <span className="text-white">{j.contractTitle || "Contract"}</span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-300">
                            {formatReminderType(j.reminderType)}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-400">
                            {j.recipientEmail || "Member"}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${jobStatusBadgeTone(
                                j.status
                              )}`}
                            >
                              {formatStatusLabel(j.status)}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-400">
                            {j.sentAt
                              ? formatDateTime(j.sentAt, tz)
                              : `Scheduled: ${formatDateTime(j.scheduledFor, tz)}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {jobsPagination.total > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3 text-xs text-slate-400">
                  <div className="flex items-center gap-3">
                    <span>
                      Total: <strong className="text-slate-200">{jobsPagination.total}</strong>
                    </span>
                    <Select
                      value={jobsLimit}
                      onChange={(e) => {
                        setJobsLimit(Number(e.target.value));
                        setJobsPage(1);
                        setJobsLoading(true);
                      }}
                      className="w-32 px-3 py-1.5 text-xs text-slate-200"
                    >
                      <option value={10}>10 / page</option>
                      <option value={20}>20 / page</option>
                      <option value={50}>50 / page</option>
                    </Select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={jobsPagination.page <= 1}
                      onClick={() => {
                        setJobsPage((p) => Math.max(1, p - 1));
                        setJobsLoading(true);
                      }}
                      className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span>
                      Page {jobsPagination.page} of {jobsPagination.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={jobsPagination.page >= jobsPagination.totalPages}
                      onClick={() => {
                        setJobsPage((p) => p + 1);
                        setJobsLoading(true);
                      }}
                      className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {loading ? (
          <ListSkeleton items={4} />
        ) : data.items.length === 0 ? (
          <EmptyState
            title="You're all caught up"
            description="Renewal reminders and approval alerts will appear here automatically."
          />
        ) : (
          <ul className="space-y-3">
            {data.items.map((n) => (
              <li
                key={n.id}
                className={`rounded-xl border p-4 transition ${
                  n.isRead
                    ? "border-slate-800 bg-slate-900/60"
                    : "border-indigo-500/40 bg-indigo-500/10"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {!n.isRead && (
                        <span className="h-2 w-2 rounded-full bg-indigo-400" />
                      )}
                      <h2 className="text-sm font-semibold text-white">{n.title}</h2>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                        {formatNotificationCategory(n.category)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-300">{n.message}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDateTime(n.createdAt, tz)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    {n.deepLink && (
                      <Link
                        href={n.deepLink}
                        className="font-semibold text-indigo-400 hover:underline"
                      >
                        View Details
                      </Link>
                    )}
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="font-medium text-slate-300 hover:text-white"
                      >
                        Mark Read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(n.id)}
                      className="font-medium text-rose-400 hover:text-rose-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {!loading && pagination.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs text-slate-400">
            <div className="flex items-center gap-3">
              <span>
                Total: <strong className="text-slate-200">{pagination.total}</strong>
              </span>
              <Select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                  setLoading(true);
                }}
                className="w-32 px-3 py-1.5 text-xs text-slate-200"
              >
                <option value={10}>10 / page</option>
                <option value={15}>15 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  setLoading(true);
                }}
                className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40"
              >
                Previous
              </button>
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => {
                  setPage((p) => p + 1);
                  setLoading(true);
                }}
                className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
