"use client";

export function SkeletonLine({ className = "h-4 w-full" }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-slate-800/80 ${className}`}
      aria-hidden="true"
    />
  );
}

export function KpiCardsSkeleton({ count = 4 }) {
  const gridCols = count === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4";
  return (
    <div className={`grid gap-4 ${gridCols}`} aria-busy="true" aria-label="Loading summary metrics">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3"
        >
          <SkeletonLine className="h-3 w-28" />
          <SkeletonLine className="h-7 w-24" />
          <SkeletonLine className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900"
      aria-busy="true"
      aria-label="Loading table data"
    >
      <div className="border-b border-slate-800 bg-slate-950/70 px-4 py-3 grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, i) => (
          <SkeletonLine key={i} className="h-3 w-20" />
        ))}
      </div>
      <div className="divide-y divide-slate-800">
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="px-4 py-4 grid gap-4 items-center"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((__, c) => (
              <SkeletonLine
                key={c}
                className={c === 0 ? "h-4 w-3/4" : "h-3.5 w-2/3"}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ListSkeleton({ items = 4 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: items }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3">
            <SkeletonLine className="h-4 w-1/3" />
            <SkeletonLine className="h-4 w-20" />
          </div>
          <SkeletonLine className="h-3 w-3/4" />
          <SkeletonLine className="h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

export function AppPageSkeleton({ kpis = 0, rows = 5 }) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex" aria-busy="true" aria-label="Loading workspace">
      <aside className="hidden md:flex w-64 shrink-0 border-r border-slate-800 bg-slate-900 flex-col p-5 space-y-6">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 animate-pulse rounded-xl bg-indigo-500/40" />
          <SkeletonLine className="h-4 w-24" />
        </div>
        <div className="space-y-2 border-y border-slate-800 py-4">
          <SkeletonLine className="h-3 w-20" />
          <SkeletonLine className="h-8 w-full" />
        </div>
        <div className="space-y-2.5 flex-1">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonLine key={i} className="h-9 w-full rounded-xl" />
          ))}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-slate-800 bg-slate-900/80 px-6 py-4 flex items-center justify-between">
          <SkeletonLine className="h-4 w-36" />
          <div className="flex items-center gap-3">
            <SkeletonLine className="h-8 w-20 rounded-xl" />
            <SkeletonLine className="h-8 w-20 rounded-xl" />
          </div>
        </header>

        <main className="flex-1 w-full px-5 py-6 sm:px-8 lg:px-10">
          <div className="w-full space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-2">
                <SkeletonLine className="h-7 w-52" />
                <SkeletonLine className="h-4 w-72" />
              </div>
              <SkeletonLine className="h-9 w-32 rounded-xl" />
            </div>
            {kpis > 0 && <KpiCardsSkeleton count={kpis} />}
            <TableSkeleton rows={rows} cols={5} />
          </div>
        </main>
      </div>
    </div>
  );
}
