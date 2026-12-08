"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logoutAccount } from "@/lib/authApi";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", active: true },
  { label: "Contracts", href: "/contracts", active: true },
  { label: "Vendors", href: "/vendors", active: true },
  { label: "Renewal Center", href: "/renewals", active: false },
  { label: "Approvals", href: "/approvals", active: false },
  { label: "Analytics", href: "/analytics", active: false },
  { label: "Notifications", href: "/notifications", active: false },
  { label: "Team", href: "/team", active: false },
  { label: "Settings", href: "/settings", active: false },
];

export default function AppShell({ session, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
          <p className="mt-1 truncate text-sm font-medium text-white">
            {session?.organization?.name || "Workspace"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            Role: <span className="text-indigo-300">{session?.role}</span>
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const isCurrent =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            if (!item.active) {
              return (
                <div
                  key={item.href}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-500 cursor-not-allowed"
                  title="Coming in next slices"
                >
                  <span>{item.label}</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                    Soon
                  </span>
                </div>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isCurrent
                    ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-medium text-white">{session?.user?.name}</p>
            <p className="truncate text-xs text-slate-400">{session?.user?.email}</p>
          </div>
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
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            Authenticated
          </span>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
