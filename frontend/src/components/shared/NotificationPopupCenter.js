"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import { formatDateTime } from "@/lib/formatters";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notificationApi";

const FALLBACK_SYNC_INTERVAL_MS = 60000;
const TOAST_AUTO_DISMISS_MS = 8500;
const MAX_VISIBLE_TOASTS = 3;

function getSeenStorageKey(session) {
  const orgId = session?.organization?.id || "org";
  const userId = session?.user?.id || "user";
  return `renewflow_seen_popup_notifs:${orgId}:${userId}`;
}

function readSeenIds(storageKey) {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function writeSeenIds(storageKey, idSet) {
  try {
    const trimmed = Array.from(idSet).slice(-100);
    sessionStorage.setItem(storageKey, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

function getToneStyles(notification) {
  if (
    notification.type === "security_alert" ||
    notification.type === "cancellation_urgent"
  ) {
    return {
      border: "border-rose-500/50",
      badge: "bg-rose-500/20 text-rose-200 border-rose-500/40",
      dot: "bg-rose-400",
      label: notification.type === "security_alert" ? "Security Alert" : "Urgent",
    };
  }
  if (
    notification.type === "renewal_reminder" ||
    notification.category === "renewals"
  ) {
    return {
      border: "border-amber-500/45",
      badge: "bg-amber-500/20 text-amber-200 border-amber-500/40",
      dot: "bg-amber-400",
      label: "Renewal",
    };
  }
  if (notification.category === "approvals") {
    return {
      border: "border-indigo-500/50",
      badge: "bg-indigo-500/20 text-indigo-200 border-indigo-500/40",
      dot: "bg-indigo-400",
      label: "Approval",
    };
  }
  return {
    border: "border-sky-500/45",
    badge: "bg-sky-500/20 text-sky-200 border-sky-500/40",
    dot: "bg-sky-400",
    label: "Update",
  };
}

export default function NotificationPopupCenter({ session, onUnreadCountChange }) {
  const router = useRouter();
  const tz = session?.organization?.timezone || "UTC";

  const [panelOpen, setPanelOpen] = useState(false);
  const [recentItems, setRecentItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [pausedToastIds, setPausedToastIds] = useState(() => new Set());
  const [busyAction, setBusyAction] = useState(false);

  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const toastTimersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const scheduleToastDismiss = useCallback(
    (id) => {
      const existing = toastTimersRef.current.get(id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, TOAST_AUTO_DISMISS_MS);
      toastTimersRef.current.set(id, timer);
    },
    []
  );

  const showToastForNotification = useCallback(
    (notification) => {
      if (!notification?.id || notification.isRead) return;
      const storageKey = getSeenStorageKey(session);
      const seenIds = readSeenIds(storageKey);
      if (seenIds.has(notification.id)) return;

      seenIds.add(notification.id);
      writeSeenIds(storageKey, seenIds);

      setToasts((prev) => {
        if (prev.some((t) => t.id === notification.id)) return prev;
        return [notification, ...prev].slice(0, MAX_VISIBLE_TOASTS);
      });
      scheduleToastDismiss(notification.id);
    },
    [scheduleToastDismiss, session]
  );

  const fetchLatestNotifications = useCallback(
    async ({ popupUnseen = true } = {}) => {
      if (!session?.organization?.id || !session?.user?.id) return;
      try {
        const res = await listNotifications({ limit: 8 });
        const items = res.data?.items || [];
        const nextUnread = res.data?.unreadCount || 0;

        setRecentItems(items);
        setUnreadCount(nextUnread);

        if (popupUnseen) {
          const storageKey = getSeenStorageKey(session);
          const seenIds = readSeenIds(storageKey);
          const unseen = items.filter((item) => !item.isRead && !seenIds.has(item.id));

          if (unseen.length > 0) {
            unseen.forEach((item) => seenIds.add(item.id));
            writeSeenIds(storageKey, seenIds);

            const batch = unseen.slice(0, MAX_VISIBLE_TOASTS);
            setToasts((prev) => {
              const existingIds = new Set(prev.map((t) => t.id));
              const merged = [...batch.filter((b) => !existingIds.has(b.id)), ...prev];
              return merged.slice(0, MAX_VISIBLE_TOASTS);
            });
            batch.forEach((item) => scheduleToastDismiss(item.id));
          }
        }
      } catch {
        // Ignore transient background fetch errors
      }
    },
    [scheduleToastDismiss, session]
  );

  useEffect(() => {
    if (onUnreadCountChange) {
      onUnreadCountChange(unreadCount);
    }
  }, [unreadCount, onUnreadCountChange]);

  useEffect(() => {
    if (!session?.organization?.id || !session?.user?.id) return undefined;

    const timersMap = toastTimersRef.current;
    const initialTimer = setTimeout(() => {
      fetchLatestNotifications({ popupUnseen: true });
    }, 150);

    let eventSource = null;
    if (typeof EventSource !== "undefined") {
      try {
        eventSource = new EventSource(`${API_BASE_URL}/notifications/stream`, {
          withCredentials: true,
        });

        eventSource.addEventListener("notification:new", (event) => {
          try {
            const payload = JSON.parse(event.data || "{}");
            const notification = payload.notification;
            if (!notification) return;

            setRecentItems((prev) => [
              notification,
              ...prev.filter((item) => item.id !== notification.id),
            ].slice(0, 8));

            setUnreadCount((prev) => prev + 1);

            showToastForNotification(notification);
            window.dispatchEvent(new Event("renewflow:notifications-stream-received"));
          } catch {
            fetchLatestNotifications({ popupUnseen: true });
          }
        });

        eventSource.addEventListener("notification:sync", () => {
          fetchLatestNotifications({ popupUnseen: false });
        });
      } catch {
        eventSource = null;
      }
    }

    const fallbackInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchLatestNotifications({ popupUnseen: true });
      }
    }, FALLBACK_SYNC_INTERVAL_MS);

    function handleSyncEvent() {
      fetchLatestNotifications({ popupUnseen: true });
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        fetchLatestNotifications({ popupUnseen: true });
      }
    }

    window.addEventListener("renewflow:notifications-updated", handleSyncEvent);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(fallbackInterval);
      if (eventSource) {
        eventSource.close();
      }
      window.removeEventListener("renewflow:notifications-updated", handleSyncEvent);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      timersMap.forEach((t) => clearTimeout(t));
      timersMap.clear();
    };
  }, [fetchLatestNotifications, session?.organization?.id, session?.user?.id, showToastForNotification]);

  useEffect(() => {
    if (!panelOpen) return undefined;

    function handleOutsideClick(e) {
      if (
        buttonRef.current?.contains(e.target) ||
        panelRef.current?.contains(e.target)
      ) {
        return;
      }
      setPanelOpen(false);
    }

    function handleEsc(e) {
      if (e.key === "Escape") setPanelOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [panelOpen]);

  async function handleMarkRead(notificationId) {
    try {
      await markNotificationRead(notificationId);
      dismissToast(notificationId);
      await fetchLatestNotifications({ popupUnseen: false });
      window.dispatchEvent(new Event("renewflow:notifications-updated"));
    } catch {
      // Ignore error
    }
  }

  async function handleMarkAllRead() {
    setBusyAction(true);
    try {
      await markAllNotificationsRead();
      setToasts([]);
      await fetchLatestNotifications({ popupUnseen: false });
      window.dispatchEvent(new Event("renewflow:notifications-updated"));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleOpenNotification(notification) {
    if (!notification.isRead) {
      try {
        await markNotificationRead(notification.id);
      } catch {
        // Proceed with navigation even if read update fails
      }
    }
    dismissToast(notification.id);
    setPanelOpen(false);
    await fetchLatestNotifications({ popupUnseen: false });
    router.push(notification.deepLink || "/notifications");
  }

  function handleMouseEnterToast(id) {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setPausedToastIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  function handleMouseLeaveToast(id) {
    setPausedToastIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    scheduleToastDismiss(id);
  }

  return (
    <>
      <div className="relative">
        <button
          ref={buttonRef}
          type="button"
          onClick={() => {
            const next = !panelOpen;
            setPanelOpen(next);
            if (next) {
              fetchLatestNotifications({ popupUnseen: false });
            }
          }}
          className={`relative rounded-xl border px-3 py-1.5 text-xs font-medium transition flex items-center gap-1.5 ${
            panelOpen
              ? "border-indigo-500 bg-indigo-500/15 text-indigo-200"
              : "border-slate-700/80 bg-slate-950 text-slate-200 hover:border-slate-500"
          }`}
          aria-expanded={panelOpen}
          aria-haspopup="dialog"
          aria-label="Notifications Inbox Popup"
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
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        {panelOpen && (
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Recent notifications"
            className="absolute right-0 mt-2.5 z-50 w-80 sm:w-96 rounded-2xl border border-slate-700/80 bg-slate-900/95 shadow-2xl shadow-black/70 backdrop-blur-md overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Notifications</h3>
                <p className="text-[11px] text-slate-400">
                  {unreadCount} unread in {session?.organization?.name || "workspace"}
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleMarkAllRead}
                  className="text-xs font-medium text-indigo-400 hover:text-indigo-300 disabled:opacity-50"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/80">
              {recentItems.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-400">
                  You&apos;re all caught up. No notifications yet.
                </div>
              ) : (
                recentItems.map((n) => {
                  const tone = getToneStyles(n);
                  return (
                    <div
                      key={n.id}
                      className={`px-4 py-3 transition ${
                        n.isRead ? "bg-transparent hover:bg-slate-800/40" : "bg-indigo-500/8 hover:bg-indigo-500/12"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenNotification(n)}
                          className="text-left flex-1 min-w-0"
                        >
                          <div className="flex items-center gap-1.5">
                            {!n.isRead && (
                              <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
                            )}
                            <p className="truncate text-xs font-semibold text-white">
                              {n.title}
                            </p>
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-slate-300">
                            {n.message}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-500">
                            {formatDateTime(n.createdAt, tz)}
                          </p>
                        </button>

                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => handleMarkRead(n.id)}
                            title="Mark as read"
                            className="shrink-0 rounded-lg border border-slate-700/80 px-2 py-1 text-[10px] text-slate-300 hover:border-slate-500 hover:text-white"
                          >
                            Read
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t border-slate-800 bg-slate-950/60 px-4 py-2.5 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setPanelOpen(false);
                  router.push("/notifications");
                }}
                className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
              >
                Open Full Notification Center &rarr;
              </button>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live Floating Popup Toasts */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="Live notification popups"
          className="fixed bottom-5 right-5 z-50 flex w-[calc(100vw-2.5rem)] max-w-sm flex-col gap-3 pointer-events-none"
        >
          {toasts.map((item) => {
            const tone = getToneStyles(item);
            const isPaused = pausedToastIds.has(item.id);
            return (
              <div
                key={item.id}
                onMouseEnter={() => handleMouseEnterToast(item.id)}
                onMouseLeave={() => handleMouseLeaveToast(item.id)}
                className={`pointer-events-auto rounded-2xl border ${tone.border} bg-slate-900/95 p-4 shadow-2xl shadow-black/75 backdrop-blur-md transition-all`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${tone.dot} animate-pulse`} />
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${tone.badge}`}
                    >
                      {tone.label}
                    </span>
                    {isPaused && (
                      <span className="text-[10px] text-slate-500">Paused</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(item.id)}
                    aria-label="Dismiss notification popup"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    ✕
                  </button>
                </div>

                <h4 className="mt-2 text-sm font-semibold text-white">{item.title}</h4>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-300">
                  {item.message}
                </p>

                <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => handleOpenNotification(item)}
                    className="rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400 transition"
                  >
                    View Details
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkRead(item.id)}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white transition"
                  >
                    Mark Read
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
