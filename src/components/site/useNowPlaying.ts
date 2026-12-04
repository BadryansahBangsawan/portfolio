"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";

import type { NowPlaying } from "@/server/integrations/spotify";

const fetcher = (url: string) => fetch(url).then((r) => r.json() as Promise<NowPlaying>);

/**
 * Polls Spotify every 5s while the tab is visible, refreshes right when the
 * current track should end, and advances the progress locally every second.
 */
export const useNowPlaying = () => {
  const [fetchedAt, setFetchedAt] = useState(0);
  const [now, setNow] = useState(0);
  const { data, mutate } = useSWR("/api/now-playing", fetcher, {
    refreshInterval: 5_000,
    revalidateOnFocus: true,
    dedupingInterval: 2_000,
    onSuccess: () => setFetchedAt(Date.now()),
  });

  // Ask again as soon as the song should be over instead of waiting for the next poll.
  const remaining = data?.isPlaying ? data.durationMs - data.progressMs : null;
  useEffect(() => {
    if (remaining === null || !fetchedAt) return;
    const id = setTimeout(() => mutate(), Math.max(remaining, 0) + 800);
    return () => clearTimeout(id);
  }, [remaining, fetchedAt, mutate]);

  useEffect(() => {
    if (!data?.isPlaying) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [data?.isPlaying]);

  if (!data?.isPlaying) return { playing: null };
  const elapsed = fetchedAt && now > fetchedAt ? now - fetchedAt : 0;
  return {
    playing: {
      ...data,
      progressMs: Math.min(data.progressMs + elapsed, data.durationMs),
    },
  };
};

export const formatMs = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
