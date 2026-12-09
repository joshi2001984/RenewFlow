"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { formatDate } from "@/lib/formatters";
import {
  createInvitation,
  listTeam,
  resendInvitation,
  revokeInvitation,
  updateMember,
} from "@/lib/teamApi";
import { useAuthSession } from "@/lib/useAuthSession";

export default function TeamPage() {
  const { session, loading: sessionLoading, error: sessionError, reload } =
    useAuthSession();

  const [data, setData] = useState({ members: [], invitations: [], departments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);

  const [inviteForm, setInviteForm] = useState({
    email: "",
    role: "Employee",
    departmentId: "",
  });
  const [inviting, setInviting] = useState(false);
  const [lastInviteUrl, setLastInviteUrl] = useState("");
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;

    listTeam()
      .then((res) => {
        if (!cancelled) {
          setData(res.data);
          setError("");
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Unable to load team");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session, refreshToken]);

  async function handleInvite(e) {
    e.preventDefault();
    setError("");
    setStatusMsg("");
    setLastInviteUrl("");

    if (!inviteForm.email.trim()) {
      setError("Enter a teammate's work email.");
      return;
    }

    setInviting(true);
    try {
      const res = await createInvitation({
        email: inviteForm.email.trim(),
        role: inviteForm.role,
        departmentId: inviteForm.departmentId || null,
      });
      setInviteForm({ email: "", role: "Employee", departmentId: "" });
      setLastInviteUrl(res.data?.acceptUrl || "");
      setStatusMsg(`Invitation sent to ${res.data?.invitation?.email}.`);
      setRefreshToken((t) => t + 1);
    } catch (err) {
      setError(err.message || "Unable to send invitation");
    } finally {
      setInviting(false);
    }
  }

  async function handleUpdateMember(memberId, patch) {
    setError("");
    setStatusMsg("");
    try {
      await updateMember(memberId, patch);
      setStatusMsg("Member updated.");
      setRefreshToken((t) => t + 1);
    } catch (err) {
      setError(err.message || "Unable to update member");
    }
  }

  async function handleResend(invId) {
    setError("");
    setStatusMsg("");
    try {
      const res = await resendInvitation(invId);
      setLastInviteUrl(res.data?.acceptUrl || "");
      setStatusMsg(`Resent invitation to ${res.data?.invitation?.email}.`);
      setRefreshToken((t) => t + 1);
    } catch (err) {
      setError(err.message || "Unable to resend invitation");
    }
  }

  async function handleConfirmRevoke() {
    if (!revokeTarget) return;
    setActionLoading(true);
    try {
      await revokeInvitation(revokeTarget.id);
      setRevokeTarget(null);
      setStatusMsg("Invitation revoked.");
      setRefreshToken((t) => t + 1);
    } catch (err) {
      setError(err.message || "Unable to revoke invitation");
    } finally {
      setActionLoading(false);
    }
  }

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading team...</p>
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

  const isAdmin = session.role === "Admin";
  const tz = session.organization?.timezone || "UTC";

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Team &amp; Access</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage workspace members, roles (`Admin`, `Finance`, `Employee`), departments, and invitations.
          </p>
        </div>

        {statusMsg && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 space-y-1">
            <p>{statusMsg}</p>
            {lastInviteUrl && (
              <p className="text-xs break-all text-indigo-200">
                Invite Link: <span className="underline">{lastInviteUrl}</span>
              </p>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* Invite Form (Admin only) */}
        {isAdmin && (
          <form
            onSubmit={handleInvite}
            className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-white">Invite a Teammate</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                type="email"
                value={inviteForm.email}
                onChange={(e) =>
                  setInviteForm((p) => ({ ...p, email: e.target.value }))
                }
                placeholder="teammate@company.com"
                className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500"
              />
              <select
                value={inviteForm.role}
                onChange={(e) =>
                  setInviteForm((p) => ({ ...p, role: e.target.value }))
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="Employee">Employee</option>
                <option value="Finance">Finance</option>
                <option value="Admin">Admin</option>
              </select>
              <select
                value={inviteForm.departmentId}
                onChange={(e) =>
                  setInviteForm((p) => ({ ...p, departmentId: e.target.value }))
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="">No department</option>
                {data.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={inviting}
                className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
              >
                {inviting ? "Sending..." : "Send Invitation"}
              </button>
            </div>
          </form>
        )}

        {/* Members Table */}
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
          <div className="border-b border-slate-800 px-5 py-4">
            <h2 className="text-base font-semibold text-white">
              Workspace Members ({data.members.length})
            </h2>
          </div>
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-400">Loading members...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Status</th>
                    {isAdmin && <th className="px-4 py-3 text-right">Manage</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {data.members.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-white">{m.name}</div>
                        <div className="text-xs text-slate-400">{m.email}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        {isAdmin ? (
                          <select
                            value={m.role}
                            onChange={(e) =>
                              handleUpdateMember(m.id, { role: e.target.value })
                            }
                            className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                          >
                            <option value="Admin">Admin</option>
                            <option value="Finance">Finance</option>
                            <option value="Employee">Employee</option>
                          </select>
                        ) : (
                          <span className="text-xs text-indigo-300">{m.role}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {isAdmin ? (
                          <select
                            value={m.departmentId || ""}
                            onChange={(e) =>
                              handleUpdateMember(m.id, {
                                departmentId: e.target.value || null,
                              })
                            }
                            className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                          >
                            <option value="">Unassigned</option>
                            {data.departments.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-300">
                            {m.departmentName || "—"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            m.status === "active"
                              ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : "border border-rose-500/30 bg-rose-500/10 text-rose-300"
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3.5 text-right text-xs">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateMember(m.id, {
                                status: m.status === "active" ? "suspended" : "active",
                              })
                            }
                            className={
                              m.status === "active"
                                ? "text-rose-400 hover:text-rose-300"
                                : "text-emerald-400 hover:text-emerald-300"
                            }
                          >
                            {m.status === "active" ? "Suspend" : "Reactivate"}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pending Invitations */}
        {isAdmin && (
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            <div className="border-b border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-white">
                Pending Invitations ({data.invitations.length})
              </h2>
            </div>
            {data.invitations.length === 0 ? (
              <p className="p-6 text-sm text-slate-400">No pending invitations.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-slate-950/70 uppercase text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Expires</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {data.invitations.map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-4 py-3 text-white font-medium">{inv.email}</td>
                        <td className="px-4 py-3 text-indigo-300">{inv.role}</td>
                        <td className="px-4 py-3 text-slate-400">
                          {formatDate(inv.expiresAt, tz)}
                        </td>
                        <td className="px-4 py-3 text-right space-x-3">
                          <button
                            type="button"
                            onClick={() => handleResend(inv.id)}
                            className="text-indigo-400 hover:underline"
                          >
                            Resend
                          </button>
                          <button
                            type="button"
                            onClick={() => setRevokeTarget(inv)}
                            className="text-rose-400 hover:underline"
                          >
                            Revoke
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke invitation?"
        description={`Cancel pending invitation for "${revokeTarget?.email}"?`}
        confirmLabel="Revoke"
        danger
        loading={actionLoading}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={handleConfirmRevoke}
      />
    </AppShell>
  );
}
