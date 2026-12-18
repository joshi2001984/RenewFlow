"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import { AppPageSkeleton, ListSkeleton } from "@/components/shared/Skeleton";
import Select from "@/components/ui/Select";
import {
  formatAuditAction,
  formatDateTime,
  formatEntityType,
  formatStatusLabel,
} from "@/lib/formatters";
import {
  archiveDepartment,
  createDepartment,
  listDepartments,
  testWorkspaceWebhook,
  updateCurrentOrganization,
  updateDepartment,
} from "@/lib/organizationApi";
import { listAuditLogs } from "@/lib/teamApi";
import { useAuthSession } from "@/lib/useAuthSession";

const TABS = [
  { id: "general", label: "General" },
  { id: "financial", label: "Financial" },
  { id: "reminders", label: "Renewal & Notifications" },
  { id: "departments", label: "Departments" },
  { id: "audit", label: "Audit Logs" },
];

function SettingsBody({ session, reloadSession }) {
  const isAdmin = session.role === "Admin";
  const canViewAudit = session.role === "Admin" || session.role === "Finance";
  const tz = session.organization?.timezone || "UTC";

  const [tab, setTab] = useState("general");
  const [orgForm, setOrgForm] = useState({
    name: session.organization?.name || "",
    industry: session.organization?.industry || "",
    size: session.organization?.size || "11-50",
    currency: session.organization?.currency || "USD",
    timezone: session.organization?.timezone || "UTC",
    reminderDaysText: (session.organization?.settings?.reminderDays || [90, 60, 30]).join(", "),
    urgentNoticeDays: String(session.organization?.settings?.urgentNoticeDays ?? 7),
    slackWebhookUrl: session.organization?.settings?.slackWebhookUrl || "",
    teamsWebhookUrl: session.organization?.settings?.teamsWebhookUrl || "",
  });

  const [departments, setDepartments] = useState([]);
  const [newDeptName, setNewDeptName] = useState("");
  const [auditData, setAuditData] = useState({
    items: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });
  const [auditEntityFilter, setAuditEntityFilter] = useState("");
  const [auditPage, setAuditPage] = useState(1);
  const [auditLoading, setAuditLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingChannel, setTestingChannel] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (tab !== "departments") return undefined;
    let cancelled = false;
    listDepartments({ status: "all" })
      .then((res) => {
        if (!cancelled) setDepartments(res.data?.items || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tab]);

  useEffect(() => {
    if (tab !== "audit" || !canViewAudit) return undefined;
    let cancelled = false;
    listAuditLogs({ entityType: auditEntityFilter, page: auditPage, limit: 25 })
      .then((res) => {
        if (!cancelled) {
          setAuditData(res.data);
          setAuditLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setAuditLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, canViewAudit, auditEntityFilter, auditPage]);

  async function handleSaveSettings(e) {
    e.preventDefault();
    setError("");
    setStatusMsg("");

    const parsedDays = orgForm.reminderDaysText
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 365);

    if (parsedDays.length === 0) {
      setError("Enter at least one valid reminder day (e.g., 90, 60, 30).");
      return;
    }

    setSaving(true);
    try {
      await updateCurrentOrganization({
        name: orgForm.name.trim(),
        industry: orgForm.industry.trim(),
        size: orgForm.size,
        currency: orgForm.currency,
        timezone: orgForm.timezone,
        settings: {
          reminderDays: parsedDays,
          urgentNoticeDays: Math.max(1, Math.min(90, Number(orgForm.urgentNoticeDays) || 7)),
          slackWebhookUrl: orgForm.slackWebhookUrl.trim(),
          teamsWebhookUrl: orgForm.teamsWebhookUrl.trim(),
        },
      });
      setStatusMsg("Workspace settings saved.");
      reloadSession();
    } catch (err) {
      setError(err.message || "Unable to save settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleTestWebhook(channel) {
    setError("");
    setStatusMsg("");
    setTestingChannel(channel);
    try {
      const webhookUrl =
        channel === "slack" ? orgForm.slackWebhookUrl.trim() : orgForm.teamsWebhookUrl.trim();
      await testWorkspaceWebhook({ channel, webhookUrl });
      setStatusMsg(
        `Test ${channel === "slack" ? "Slack" : "Microsoft Teams"} alert delivered!`
      );
    } catch (err) {
      setError(err.message || "Webhook test failed");
    } finally {
      setTestingChannel("");
    }
  }

  async function handleAddDept(e) {
    e.preventDefault();
    if (!newDeptName.trim()) return;
    setError("");
    try {
      const res = await createDepartment({ name: newDeptName.trim() });
      setDepartments((prev) => [...prev, res.data]);
      setNewDeptName("");
    } catch (err) {
      setError(err.message || "Unable to create department");
    }
  }

  async function handleToggleDeptStatus(dept) {
    setError("");
    try {
      const res =
        dept.status === "archived"
          ? await updateDepartment(dept.id, { status: "active" })
          : await archiveDepartment(dept.id);
      setDepartments((prev) => prev.map((d) => (d.id === dept.id ? res.data : d)));
    } catch (err) {
      setError(err.message || "Unable to update department");
    }
  }

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Workspace Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage organization profile, currency, timezone, reminder defaults, departments, and audit logs.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setStatusMsg("");
              setError("");
              if (t.id === "audit" && canViewAudit) {
                setAuditLoading(true);
              }
            }}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
              tab === t.id
                ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {statusMsg}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {["general", "financial", "reminders"].includes(tab) && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4"
        >
          {tab === "general" && (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-200">Company name</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={orgForm.name}
                  onChange={(e) => setOrgForm((p) => ({ ...p, name: e.target.value }))}
                  className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-200">Industry</label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={orgForm.industry}
                    onChange={(e) => setOrgForm((p) => ({ ...p, industry: e.target.value }))}
                    className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-200">Company size</label>
                  <Select
                    disabled={!isAdmin}
                    value={orgForm.size}
                    onChange={(e) => setOrgForm((p) => ({ ...p, size: e.target.value }))}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                  >
                    {["1-10", "11-50", "51-200", "201-500", "500+"].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </>
          )}

          {tab === "financial" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-200">Default currency</label>
                <Select
                  disabled={!isAdmin}
                  value={orgForm.currency}
                  onChange={(e) => setOrgForm((p) => ({ ...p, currency: e.target.value }))}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                >
                  {["USD", "INR", "EUR", "GBP", "CAD", "AUD", "SGD"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-200">Workspace timezone</label>
                <Select
                  disabled={!isAdmin}
                  value={orgForm.timezone}
                  onChange={(e) => setOrgForm((p) => ({ ...p, timezone: e.target.value }))}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
                >
                  {[
                    "UTC",
                    "Asia/Kolkata",
                    "America/New_York",
                    "America/Los_Angeles",
                    "Europe/London",
                    "Europe/Berlin",
                    "Asia/Singapore",
                  ].map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          )}

          {tab === "reminders" && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-200">
                    Renewal reminder days (comma-separated)
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={orgForm.reminderDaysText}
                    onChange={(e) =>
                      setOrgForm((p) => ({ ...p, reminderDaysText: e.target.value }))
                    }
                    placeholder="90, 60, 30"
                    className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-200">
                    Urgent notice reminder (days before cancellation deadline)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="90"
                    disabled={!isAdmin}
                    value={orgForm.urgentNoticeDays}
                    onChange={(e) =>
                      setOrgForm((p) => ({ ...p, urgentNoticeDays: e.target.value }))
                    }
                    className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="border-t border-slate-800 pt-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Slack &amp; Microsoft Teams Webhook Alerts
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Forward renewal deadlines, approval updates, and Admin security alerts directly to team channels.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Slack Incoming Webhook URL
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        type="url"
                        disabled={!isAdmin}
                        value={orgForm.slackWebhookUrl}
                        onChange={(e) =>
                          setOrgForm((p) => ({ ...p, slackWebhookUrl: e.target.value }))
                        }
                        placeholder="https://hooks.slack.com/services/..."
                        className="rf-input flex-1 min-w-0 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 text-xs text-white placeholder-slate-500 disabled:opacity-60"
                      />
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={testingChannel === "slack" || !orgForm.slackWebhookUrl.trim()}
                          onClick={() => handleTestWebhook("slack")}
                          className="rf-btn-secondary shrink-0 rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:border-indigo-400 disabled:opacity-40"
                        >
                          {testingChannel === "slack" ? "Sending..." : "Test"}
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Microsoft Teams Incoming Webhook URL
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        type="url"
                        disabled={!isAdmin}
                        value={orgForm.teamsWebhookUrl}
                        onChange={(e) =>
                          setOrgForm((p) => ({ ...p, teamsWebhookUrl: e.target.value }))
                        }
                        placeholder="https://outlook.office.com/webhook/..."
                        className="rf-input flex-1 min-w-0 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 text-xs text-white placeholder-slate-500 disabled:opacity-60"
                      />
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={testingChannel === "teams" || !orgForm.teamsWebhookUrl.trim()}
                          onClick={() => handleTestWebhook("teams")}
                          className="rf-btn-secondary shrink-0 rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:border-indigo-400 disabled:opacity-40"
                        >
                          {testingChannel === "teams" ? "Sending..." : "Test"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {isAdmin && (
            <div className="flex justify-end pt-3 border-t border-slate-800">
              <button
                type="submit"
                disabled={saving}
                className="rf-btn-primary rounded-xl bg-indigo-500 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          )}
        </form>
      )}

      {tab === "departments" && (
        <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          {isAdmin && (
            <form onSubmit={handleAddDept} className="flex gap-3">
              <input
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="Add new department..."
                className="rf-input flex-1 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 text-sm text-white"
              />
              <button
                type="submit"
                className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white"
              >
                Add
              </button>
            </form>
          )}
          <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60">
            {departments.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <div>
                  <span className="font-medium text-white">{d.name}</span>
                  <span className="ml-2 text-xs text-slate-400">({formatStatusLabel(d.status)})</span>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleToggleDeptStatus(d)}
                    className="text-xs font-medium text-indigo-400 hover:underline"
                  >
                    {d.status === "archived" ? "Restore" : "Archive"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "audit" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          {!canViewAudit ? (
            <p className="text-sm text-slate-400">
              Audit history is restricted to Admin and Finance roles.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-white">Organization Audit Trail</h2>
                <Select
                  value={auditEntityFilter}
                  onChange={(e) => {
                    setAuditEntityFilter(e.target.value);
                    setAuditPage(1);
                    setAuditLoading(true);
                  }}
                  className="w-44 px-3 py-1.5 text-xs"
                >
                  <option value="">All Entities</option>
                  <option value="contract">Contracts</option>
                  <option value="membership">Team Members</option>
                  <option value="invitation">Invitations</option>
                </Select>
              </div>
              {auditLoading ? (
                <ListSkeleton items={4} />
              ) : auditData.items.length === 0 ? (
                <p className="text-sm text-slate-400">No audit records match your filter.</p>
              ) : (
                <>
                  <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60">
                    {auditData.items.map((a) => (
                      <li
                        key={a.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-indigo-300">
                            {formatAuditAction(a.action)}
                          </span>
                          <span className="ml-2 text-slate-400">
                            by {a.actor?.name || "System"} ({formatEntityType(a.entityType)})
                          </span>
                        </div>
                        <span className="text-slate-500">
                          {formatDateTime(a.createdAt, tz)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-400">
                    <span>
                      Total: <strong className="text-slate-200">{auditData.pagination?.total ?? auditData.items.length}</strong> events
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={auditPage <= 1}
                        onClick={() => {
                          setAuditLoading(true);
                          setAuditPage((p) => Math.max(1, p - 1));
                        }}
                        className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <span>
                        Page {auditData.pagination?.page || auditPage} of{" "}
                        {auditData.pagination?.totalPages || 1}
                      </span>
                      <button
                        type="button"
                        disabled={auditPage >= (auditData.pagination?.totalPages || 1)}
                        onClick={() => {
                          setAuditLoading(true);
                          setAuditPage((p) => p + 1);
                        }}
                        className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const { session, loading, error, reload } = useAuthSession();

  if (loading) {
    return <AppPageSkeleton rows={4} />;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
        <div className="max-w-md rounded-xl border border-rose-500/30 bg-slate-900 p-6 text-center">
          <p className="text-sm text-rose-300">{error}</p>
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
      <SettingsBody
        key={session.organization.id}
        session={session}
        reloadSession={reload}
      />
    </AppShell>
  );
}
