"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import PasswordInput from "@/components/ui/PasswordInput";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { acceptInvitation, previewInvitation } from "@/lib/teamApi";

function AcceptInviteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [inviteInfo, setInviteInfo] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState(token ? "" : "Missing invitation token in link.");

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    previewInvitation(token)
      .then((res) => {
        if (!cancelled) {
          setInviteInfo(res.data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Invalid or expired invitation link");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await acceptInvitation({
        token,
        ...(inviteInfo?.existingUser ? {} : { name: name.trim() }),
        password,
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err.message || "Unable to accept invitation");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-xl">
      <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-400">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-indigo-500 text-xs font-bold text-white">
          RF
        </span>
        RenewFlow
      </Link>

      {loading ? (
        <p className="mt-6 text-sm text-slate-400">Validating invitation...</p>
      ) : !inviteInfo ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
          <Link href="/login" className="inline-block text-sm text-indigo-400 hover:underline">
            Go to Login &rarr;
          </Link>
        </div>
      ) : (
        <>
          <h1 className="mt-4 text-2xl font-bold text-white">
            Join {inviteInfo.organizationName}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {inviteInfo.invitedByName} invited <strong>{inviteInfo.email}</strong> as{" "}
            <span className="text-indigo-300 font-medium">{inviteInfo.role}</span>.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {!inviteInfo.existingUser && (
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-slate-200">
                  Full name
                </label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
            )}

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-200">
                {inviteInfo.existingUser
                  ? "Confirm your RenewFlow password"
                  : "Create password (min 8 chars)"}
              </label>
              <PasswordInput
                id="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
            >
              {submitting ? "Joining..." : "Accept Invitation & Join"}
            </button>
          </form>
        </>
      )}
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <div className="relative min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4 py-12">
      <div className="fixed top-4 right-4 z-30">
        <ThemeToggle />
      </div>
      <Suspense fallback={<div className="text-sm text-slate-400">Loading...</div>}>
        <AcceptInviteForm />
      </Suspense>
    </div>
  );
}
