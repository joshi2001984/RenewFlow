"use client";

import { useCallback, useEffect, useState } from "react";

export const TOTAL_OTP_SECONDS = 10 * 60;

export function formatCountdown(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const mins = String(Math.floor(safe / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function useOtpCountdown(initialExpiresAt) {
  const [deadlineMs, setDeadlineMs] = useState(() => {
    const parsed = initialExpiresAt ? Date.parse(initialExpiresAt) : NaN;
    return Number.isFinite(parsed) ? parsed : null;
  });

  const [secondsLeft, setSecondsLeft] = useState(() =>
    initialExpiresAt && Number.isFinite(Date.parse(initialExpiresAt))
      ? TOTAL_OTP_SECONDS
      : null
  );

  useEffect(() => {
    if (!deadlineMs) return undefined;

    function syncRemaining() {
      const remaining = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
      setSecondsLeft(remaining);
    }

    const initialTick = setTimeout(syncRemaining, 0);
    const interval = setInterval(syncRemaining, 1000);

    return () => {
      clearTimeout(initialTick);
      clearInterval(interval);
    };
  }, [deadlineMs]);

  const resetDeadline = useCallback((nextExpiresAt) => {
    const parsed = nextExpiresAt ? Date.parse(nextExpiresAt) : NaN;
    setDeadlineMs(Number.isFinite(parsed) ? parsed : Date.now() + TOTAL_OTP_SECONDS * 1000);
    setSecondsLeft(TOTAL_OTP_SECONDS);
  }, []);

  const isExpired = secondsLeft === 0;
  const isUrgent = secondsLeft !== null && secondsLeft > 0 && secondsLeft <= 60;
  const progressPct =
    secondsLeft !== null
      ? Math.min(100, Math.round((secondsLeft / TOTAL_OTP_SECONDS) * 100))
      : 0;

  return {
    secondsLeft,
    isExpired,
    isUrgent,
    progressPct,
    formattedTime: secondsLeft !== null ? formatCountdown(secondsLeft) : null,
    resetDeadline,
  };
}
