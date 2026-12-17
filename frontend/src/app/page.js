import Link from "next/link";
import ThemeToggle from "@/components/ui/ThemeToggle";

const HIGHLIGHTS = [
  {
    title: "Cancellation Deadline Engine",
    description:
      "Automatically tracks notice windows before auto-renewals lock your team into another term.",
  },
  {
    title: "Structured Approval Workflow",
    description:
      "Route renew or cancel decisions through Finance and Admins with full version & audit history.",
  },
  {
    title: "Multi-Tenant Workspaces",
    description:
      "Every vendor, contract, document, and reminder stays strictly isolated to your organization.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white">
              RF
            </span>
            <span>RenewFlow</span>
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400 transition"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 py-20 md:py-28">
          <div className="max-w-3xl">
            <span className="inline-flex items-center rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              Contract &amp; Subscription Renewal Platform
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Never miss a SaaS renewal or cancellation notice deadline again.
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-slate-300">
              RenewFlow centralizes vendor contracts, calculates notice deadlines, sends
              deduplicated reminders, and manages renewal approvals across your team.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/register"
                className="rounded-lg bg-indigo-500 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-400 transition"
              >
                Create workspace
              </Link>
              <Link
                href="/login"
                className="rounded-lg border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500 hover:text-white transition"
              >
                Sign in to existing workspace
              </Link>
            </div>
          </div>

          <div className="mt-16 grid gap-6 md:grid-cols-3">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-6"
              >
                <h2 className="text-base font-semibold text-white">{item.title}</h2>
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
