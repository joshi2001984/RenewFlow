"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logoutAccount, switchOrganization } from "@/lib/authApi";
import { listNotifications } from "@/lib/notificationApi";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Contracts", href: "/contracts" },
  { label: "Vendors", href: "/vendors" },
  { label: "Renewal Center", href: "/renewals" },
  { label: "Approvals", href: "/approvals" },
  { label: "Analytics", href: "/analytics" },
  { label: "Notifications", href: "/notifications" },
  { label: "Team", href: "/team" },
  { label: "Settings", href: "/settings" },
];

export default function AppShell({ session, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [switchingOrg, setSwitchingOrg] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;
    listNotifications({ limit: 1 })
      .then((res) => {
        if (!cancelled) {
          setUnreadCount(res.data?.unreadCount || 0);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session, pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logoutAccount();
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleSwitchWorkspace(organizationId) {
    if (!organizationId || organizationId === session?.organization?.id) return;
    setSwitchingOrg(true);
    try {
      await switchOrganization(organizationId);
      window.dispatchEvent(new Event("renewflow:workspace-switched"));
      router.push("/dashboard");
      router.refresh();
    } finally {
      setSwitchingOrg(false);
    }
  }

  const memberships = session?.memberships || [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-800 bg-slate-900 flex flex-col transition-transform md:static md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <Link href="/dashboard" className="flex items-center gap-2.5 font-semibold text-white">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-indigo-500 text-xs font-bold text-white">
              RF
            </span>
            <span>RenewFlow</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-slate-400 hover:text-white md:hidden"
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>

        <div className="border-b border-slate-800 px-5 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          {memberships.length > 1 ? (
            <select
              value={session?.organization?.id || ""}
              disabled={switchingOrg}
              onChange={(e) => handleSwitchWorkspace(e.target.value)}
              aria-label="Switch active workspace"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm font-medium text-white focus:border-indigo-500 focus:outline-none"
            >
              {memberships.map((m) => (
                <option key={m.organizationId} value={m.organizationId}>
                  {m.organization?.name || "Workspace"} ({m.role})
                </option>
              ))}
            </select>
          ) : (
            <p className="mt-1 truncate text-sm font-medium text-white">
              {session?.organization?.name || "Workspace"}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-400">
            Role: <span className="text-indigo-300">{session?.role}</span>
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const isCurrent =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isCurrent
                    ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <span>{item.label}</span>
                {item.href === "/notifications" && unreadCount > 0 && (
                  <span className="rounded-full bg-indigo-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 space-y-3">
          <Link
            href="/profile"
            onClick={() => setMobileOpen(false)}
            className="block rounded-lg p-1.5 -m-1.5 hover:bg-slate-800/70 transition"
          >
            <p className="truncate text-sm font-medium text-white">{session?.user?.name}</p>
            <p className="truncate text-xs text-slate-400">{session?.user?.email}</p>
            <p className="mt-0.5 text-[11px] text-indigo-400">View profile &rarr;</p>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white disabled:opacity-60 transition"
          >
            {loggingOut ? "Signing out..." : "Logout"}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-slate-800 bg-slate-900/60 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md border border-slate-700 px-2.5 py-1.5 text-sm text-slate-300 md:hidden"
              aria-label="Open sidebar"
            >
              Menu
            </button>
            <span className="text-sm font-medium text-slate-300">
              {session?.organization?.name}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/notifications"
              className="relative rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 flex items-center gap-1.5"
              aria-label="Notifications"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                className="h-4 w-4 text-slate-300"
              >
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              <span>Inbox</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-indigo-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link
              href="/profile"
              className="hidden sm:inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 hover:border-emerald-400"
            >
              {session?.role}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
