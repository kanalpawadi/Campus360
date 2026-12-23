"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "./supabase/client";
import type { Issue } from "./types";

/**
 * Loads issues visible to the current user (RLS decides which) and
 * reloads them live whenever any issue changes (Supabase Realtime).
 */
export function useIssues(enabled: boolean, limit = 200) {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const { data, error: err } = await getSupabase()
      .from("issues")
      .select("*, classes(name)")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (err) setError(err.message);
    else {
      setError(null);
      setIssues((data ?? []) as Issue[]);
    }
    setLoading(false);
  }, [limit]);

  useEffect(() => {
    if (!enabled) return;
    const supabase = getSupabase();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Coalesce bursts of changes into one reload.
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(reload, 250);
    };

    schedule();
    const channel = supabase
      .channel(`issues-live-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "issues" }, schedule)
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [enabled, reload]);

  return { issues, loading, error, reload };
}
