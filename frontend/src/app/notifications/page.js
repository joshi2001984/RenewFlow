"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import EmptyState from "@/components/shared/EmptyState";
import { formatDateTime } from "@/lib/formatters";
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

export default function NotificationsPage() {
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [activeTab, setActiveTab] = useState("all");
  const [data, setData] = useState({ items: [], unreadCount: 0 });
  const [jobs, setJobs] = useState([]);
  const [showJobs, setShowJobs] = useState(false);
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

    listNotifications({ category, unreadOnly: current.unreadOnly })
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
  }, [session, activeTab, refreshToken]);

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
      setRefreshToken((t) => t + 1);
      window.dispatchEvent(new Event("renewflow:notifications-updated"));
    } catch (err) {
      setError(err.message || "Unable to delete notification");
    }
  }

  async function handleRunReminders() {
    setRunningReminders(true);
    setStatusMessage("");
    setError("");
    try {
      const res = await runReminderCycleNow();
      const d = res.data;
      setStatusMessage(
        `Reminder check complete: ${d.scheduledCount} queued, ${d.sentCount} sent, ${d.failedCount} failed.`
      );
      setRefreshToken((t) => t + 1);
      window.dispatchEvent(new Event("renewflow:notifications-updated"));
      if (showJobs) {
        const jobRes = await listReminderJobs();
        setJobs(jobRes.data?.items || []);
      }
    } catch (err) {
      setError(err.message || "Unable to run reminder worker");
    } finally {
      setRunningReminders(false);
    }
  }

  async function handleToggleJobs() {
    const next = !showJobs;
    setShowJobs(next);
    if (next) {
      try {
        const res = await listReminderJobs();
        setJobs(res.data?.items || []);
      } catch (err) {
        setError(err.message || "Unable to load reminder jobs");
      }
    }
  }

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading notifications...</p>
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
  const isAdmin = session.role === "Admin";
  const isManager = session.role === "Admin" || session.role === "Finance";

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-5xl space-y-6">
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
                className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
              >
                {showJobs ? "Hide Reminder Log" : "Reminder Jobs Log"}
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={handleRunReminders}
                disabled={runningReminders}
                className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20 disabled:opacity-50"
              >
                {runningReminders ? "Running..." : "Run Reminder Check Now"}
              </button>
            )}
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={data.unreadCount === 0}
              className="rounded-lg bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-40"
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

        {showJobs && (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Scheduled Reminder Jobs (Deduplicated)
            </h2>
            {jobs.length === 0 ? (
              <p className="text-xs text-slate-400">No reminder jobs scheduled yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400 uppercase">
                    <tr>
                      <th className="py-2 pr-3">Contract</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Recipient</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Sent At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {jobs.map((j) => (
                      <tr key={j.id}>
                        <td className="py-2 pr-3 text-white">{j.contractTitle || j.contractId}</td>
                        <td className="py-2 pr-3 text-slate-300">{j.reminderType}</td>
                        <td className="py-2 pr-3 text-slate-400">{j.recipientEmail || "Member"}</td>
                        <td className="py-2 pr-3 text-indigo-300">{j.status}</td>
                        <td className="py-2 text-slate-400">{formatDateTime(j.sentAt, tz)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400">
            Loading notifications...
          </div>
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
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                        {n.category}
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
      </div>
    </AppShell>
  );
}
