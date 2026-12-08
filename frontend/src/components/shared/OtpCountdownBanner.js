"use client";

export default function OtpCountdownBanner({
  secondsLeft,
  isExpired,
  isUrgent,
  progressPct,
  formattedTime,
}) {
  if (secondsLeft === null) return null;

  return (
    <div
      className={`mb-4 rounded-lg border px-4 py-3 text-sm ${
        isExpired
          ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
          : isUrgent
          ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
          : "border-slate-700 bg-slate-950/80 text-slate-200"
      }`}
    >
      <div className="flex items-center justify-between">
        <span>{isExpired ? "OTP expired" : "OTP expires in"}</span>
        <span className="font-mono text-base font-bold tracking-wider">
          {formattedTime}
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full transition-all duration-500 ${
            isExpired
              ? "bg-rose-500"
              : isUrgent
              ? "bg-amber-400"
              : "bg-indigo-500"
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>
      {isExpired && (
        <p className="mt-2 text-xs text-rose-300">
          Click &ldquo;Resend OTP&rdquo; below to get a fresh 10-minute code.
        </p>
      )}
    </div>
  );
}
