"use client";

export default function EmptyState({ title, description, action = null }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 px-6 py-12 text-center shadow-sm">
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
