"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import PasswordInput from "@/components/ui/PasswordInput";
import {
  changeMyPassword,
  logoutAccount,
  switchOrganization,
  updateMyProfile,
} from "@/lib/authApi";
import { useAuthSession } from "@/lib/useAuthSession";

function ProfileBody({ session, reloadSession }) {
  const router = useRouter();
  const [profileForm, setProfileForm] = useState({
    name: session.user?.name || "",
    jobTitle: session.user?.profile?.jobTitle || "",
    phone: session.user?.profile?.phone || "",
  });
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  async function handleSaveProfile(e) {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    setSavingProfile(true);
    try {
      await updateMyProfile(profileForm);
      setMsg("Profile updated successfully.");
      reloadSession();
    } catch (err) {
      setErrMsg(err.message || "Unable to update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setErrMsg("New passwords do not match.");
      return;
    }
    setSavingPw(true);
    try {
      await changeMyPassword(pwForm);
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setMsg("Password changed successfully.");
    } catch (err) {
      setErrMsg(err.message || "Unable to change password");
    } finally {
      setSavingPw(false);
    }
  }

  async function handleSwitch(orgId) {
    await switchOrganization(orgId);
    window.dispatchEvent(new Event("renewflow:workspace-switched"));
    reloadSession();
    router.push("/dashboard");
    router.refresh();
  }

  async function handleLogout() {
    await logoutAccount();
    router.push("/login");
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Your Profile</h1>
          <p className="mt-1 text-sm text-slate-400">{session.user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
        >
          Logout
        </button>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {msg}
        </div>
      )}

      {errMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {errMsg}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-white">Personal Details</h2>
          <div>
            <label className="block text-sm font-medium text-slate-200">Full name</label>
            <input
              type="text"
              value={profileForm.name}
              onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
              className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-200">Job title</label>
            <input
              type="text"
              value={profileForm.jobTitle}
              onChange={(e) =>
                setProfileForm((p) => ({ ...p, jobTitle: e.target.value }))
              }
              placeholder="VP of Finance"
              className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-200">Phone</label>
            <input
              type="text"
              value={profileForm.phone}
              onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+1 555-0100"
              className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
          >
            {savingProfile ? "Saving..." : "Save Profile"}
          </button>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-white">Change Password</h2>
          <div>
            <label className="block text-sm font-medium text-slate-200">
              Current password
            </label>
            <PasswordInput
              name="currentPassword"
              value={pwForm.currentPassword}
              onChange={(e) =>
                setPwForm((p) => ({ ...p, currentPassword: e.target.value }))
              }
              placeholder="Current password"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-200">New password</label>
            <PasswordInput
              name="newPassword"
              value={pwForm.newPassword}
              onChange={(e) =>
                setPwForm((p) => ({ ...p, newPassword: e.target.value }))
              }
              placeholder="At least 8 characters"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-200">
              Confirm new password
            </label>
            <PasswordInput
              name="confirmPassword"
              value={pwForm.confirmPassword}
              onChange={(e) =>
                setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))
              }
              placeholder="Re-enter new password"
            />
          </div>
          <button
            type="submit"
            disabled={savingPw}
            className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
          >
            {savingPw ? "Updating..." : "Change Password"}
          </button>
        </form>
      </div>

      {/* Workspace Memberships */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-3">
        <h2 className="text-base font-semibold text-white">Workspace Memberships</h2>
        <ul className="divide-y divide-slate-800">
          {(session.memberships || []).map((m) => {
            const isCurrent = m.organizationId === session.organization?.id;
            return (
              <li
                key={m.id}
                className="flex items-center justify-between py-3 text-sm"
              >
                <div>
                  <span className="font-semibold text-white">
                    {m.organization?.name || "Workspace"}
                  </span>
                  <span className="ml-2 text-xs text-indigo-300">({m.role})</span>
                </div>
                {isCurrent ? (
                  <span className="text-xs text-emerald-300 font-medium">Active</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSwitch(m.organizationId)}
                    className="rounded border border-slate-700 px-3 py-1 text-xs text-slate-200 hover:border-slate-500"
                  >
                    Switch
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { session, loading, error, reload } = useAuthSession();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        <p className="text-sm">Loading profile...</p>
      </div>
    );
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
      <ProfileBody
        key={session.user.id}
        session={session}
        reloadSession={reload}
      />
    </AppShell>
  );
}
