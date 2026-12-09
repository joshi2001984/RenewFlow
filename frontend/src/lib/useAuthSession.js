"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchCurrentSession } from "./authApi";

export function useAuthSession() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetchCurrentSession();
        if (!cancelled) {
          setSession(res.data);
          setError("");
          setLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401 || err.status === 403) {
          router.replace("/login");
          return;
        }
        setError(err.message || "Failed to load workspace session");
        setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey, router]);

  const reload = useCallback(() => {
    setError("");
    setLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    function handleWorkspaceSwitch() {
      reload();
    }
    window.addEventListener("renewflow:workspace-switched", handleWorkspaceSwitch);
    return () => {
      window.removeEventListener("renewflow:workspace-switched", handleWorkspaceSwitch);
    };
  }, [reload]);

  return { session, loading, error, reload };
}
