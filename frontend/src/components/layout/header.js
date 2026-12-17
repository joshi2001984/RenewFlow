"use client";

import Link from "next/link";
import NotificationPopupCenter from "@/components/shared/NotificationPopupCenter";
import ThemeToggle from "@/components/ui/ThemeToggle";

export default function AppHeader({
  session,
  onOpenMobile,
  onUnreadCountChange,
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-900/85 backdrop-blur-md px-6 py-3.5 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          className="inline-flex items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950 p-2 text-slate-300 hover:border-slate-500 hover:text-white md:hidden"
          aria-label="Open sidebar"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <span className="text-sm font-semibold text-slate-200 truncate">
          {session?.organization?.name}
        </span>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <ThemeToggle />
        <NotificationPopupCenter
          session={session}
          onUnreadCountChange={onUnreadCountChange}
        />
        <Link
          href="/profile"
          className="hidden sm:inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 hover:border-emerald-400"
        >
          {session?.role}
        </Link>
      </div>
    </header>
  );
}
