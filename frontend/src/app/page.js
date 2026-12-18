import Link from "next/link";
import ThemeToggle from "@/components/ui/ThemeToggle";

const HIGHLIGHTS = [
  {
    title: "Cancellation Deadline Engine",
    description:
      "Automatically tracks notice windows before auto-renewals lock your team into another term.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" />
      </svg>
    ),
    tone: "bg-amber-500/15 text-amber-400",
  },
  {
    title: "Structured Approval Workflow",
    description:
      "Route renew or cancel decisions through Finance and Admins with full version & audit history.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4" />
      </svg>
    ),
    tone: "bg-emerald-500/15 text-emerald-400",
  },
  {
    title: "Multi-Tenant Workspaces",
    description:
      "Every vendor, contract, document, and reminder stays strictly isolated to your organization.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 4 7v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V7l-8-4Z" />
      </svg>
    ),
    tone: "bg-indigo-500/15 text-indigo-400",
  },
];

const PREVIEW_CONTRACTS = [
  {
    name: "AWS Enterprise Plan",
    meta: "Cloud & Infrastructure • Renews Jan 18",
    amount: "$24,000/yr",
    risk: "High risk",
    riskClass: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  },
  {
    name: "Slack Business+",
    meta: "SaaS & Productivity • Notice in 19d",
    amount: "$9,600/yr",
    risk: "Medium",
    riskClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  },
  {
    name: "Figma Organization",
    meta: "Design • Approved for renewal",
    amount: "$6,480/yr",
    risk: "Low",
    riskClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  },
];

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100 flex flex-col">
      {/* Ambient gradient highlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[48rem] -translate-x-1/2 rounded-full bg-indigo-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-40 -right-24 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl"
      />

      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500 text-sm font-bold text-white shadow-sm">
              RF
            </span>
            <span>RenewFlow</span>
          </Link>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 transition"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        <section className="mx-auto max-w-6xl px-6 py-16 md:py-24">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                Contract &amp; Subscription Renewal Platform
              </span>
              <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl leading-tight">
                Never miss a SaaS renewal or cancellation notice deadline again.
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-slate-300">
                RenewFlow centralizes vendor contracts, calculates notice deadlines, sends
                deduplicated reminders, and manages renewal approvals across your team.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/register"
                  className="rf-btn-primary rounded-xl bg-indigo-500 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-400 transition"
                >
                  Create workspace
                </Link>
                <Link
                  href="/login"
                  className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500 hover:text-white transition"
                >
                  Sign in to existing workspace
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
                <span>Role-based access (Admin, Finance, Employee)</span>
                <span>&bull;</span>
                <span>Slack &amp; Teams webhooks</span>
                <span>&bull;</span>
                <span>Multi-currency normalization</span>
              </div>
            </div>

            {/* Compact Product Preview Card */}
            <div className="lg:col-span-5">
              <div className="rf-card rounded-2xl border border-slate-800 bg-slate-900/95 p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Workspace Snapshot
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-white">
                      Northstar Ops • Annual Spend
                    </p>
                  </div>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                    Active
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <p className="text-[11px] text-slate-400">Recurring Spend</p>
                    <p className="mt-1 text-lg font-bold text-indigo-300">$40,080</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <p className="text-[11px] text-slate-400">Notice Alerts (30d)</p>
                    <p className="mt-1 text-lg font-bold text-amber-300">2 Due</p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {PREVIEW_CONTRACTS.map((c) => (
                    <div
                      key={c.name}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">{c.name}</p>
                        <p className="truncate text-[11px] text-slate-400">{c.meta}</p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <p className="text-xs font-semibold text-slate-200">{c.amount}</p>
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] ${c.riskClass}`}>
                          {c.risk}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-16 grid gap-6 md:grid-cols-3">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.title}
                className="rf-card rounded-2xl border border-slate-800 bg-slate-900/80 p-6 hover:border-slate-700 transition"
              >
                <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${item.tone}`}>
                  {item.icon}
                </div>
                <h2 className="mt-4 text-base font-semibold text-white">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
