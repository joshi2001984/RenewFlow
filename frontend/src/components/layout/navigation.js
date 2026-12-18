"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Select from "@/components/ui/Select";

export const NAV_ITEMS = [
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

function NavIcon({ href, active }) {
  const iconClass = `h-[18px] w-[18px] shrink-0 transition-colors ${
    active ? "text-indigo-400" : "text-slate-400 group-hover:text-slate-200"
  }`;

  switch (href) {
    case "/dashboard":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={iconClass} aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "/contracts":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={iconClass} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M14 3v5h5M9 13h6M9 17h4" />
        </svg>
      );
    case "/vendors":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={iconClass} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 9v.01M9 12v.01M9 15v.01" />
        </svg>
      );
    case "/renewals":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={iconClass} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 0 0-15.5-6.3L3 8M3 3v5h5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12a9 9 0 0 0 15.5 6.3L21 16m0 5v-5h-5" />
        </svg>
      );
    case "/approvals":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={iconClass} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4" />
        </svg>
      );
    case "/analytics":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={iconClass} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 20h16M7 16v-5M12 16V7M17 16v-8" />
        </svg>
      );
    case "/notifications":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={iconClass} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
      );
    case "/team":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={iconClass} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "/settings":
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={iconClass} aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09c-.74-.02-1.25.4-1.51 1Z"
          />
        </svg>
      );
  }
}

export default function AppNavigation({
  session,
  unreadCount = 0,
  mobileOpen = false,
  onCloseMobile,
  switchingOrg = false,
  onSwitchWorkspace,
  loggingOut = false,
  onLogout,
}) {
  const pathname = usePathname();
  const memberships = session?.memberships || [];

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 border-r border-slate-800 bg-slate-900 flex flex-col transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <Link href="/dashboard" className="flex items-center gap-2.5 font-semibold text-white">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500 text-xs font-bold text-white shadow-sm">
              RF
            </span>
            <span>RenewFlow</span>
          </Link>
          <button
            type="button"
            onClick={onCloseMobile}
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
            <Select
              value={session?.organization?.id || ""}
              disabled={switchingOrg}
              onChange={(e) => onSwitchWorkspace?.(e.target.value)}
              aria-label="Switch active workspace"
              className="mt-1.5 w-full px-3 py-2 text-sm font-medium"
            >
              {memberships.map((m) => (
                <option key={m.organizationId} value={m.organizationId}>
                  {m.organization?.name || "Workspace"} ({m.role})
                </option>
              ))}
            </Select>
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
                onClick={onCloseMobile}
                className={`group flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
                  isCurrent
                    ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shadow-sm"
                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white border border-transparent"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <NavIcon href={item.href} active={isCurrent} />
                  <span className="truncate">{item.label}</span>
                </span>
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
            onClick={onCloseMobile}
            className="block rounded-xl p-1.5 -m-1.5 hover:bg-slate-800/70 transition"
          >
            <p className="truncate text-sm font-medium text-white">{session?.user?.name}</p>
            <p className="truncate text-xs text-slate-400">{session?.user?.email}</p>
            <p className="mt-0.5 text-[11px] text-indigo-400">View profile &rarr;</p>
          </Link>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="rf-btn-secondary w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white disabled:opacity-60 transition"
          >
            {loggingOut ? "Signing out..." : "Logout"}
          </button>
        </div>
      </aside>
    </>
  );
}
