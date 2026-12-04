"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";

import type { NowCoding } from "@/server/integrations/github-activity";

import { subscribeStatus } from "./statusSocket";

export type Coding = Extract<NowCoding, { isCoding: true }>;

const fetcher = (url: string) => fetch(url).then((r) => r.json() as Promise<NowCoding>);

/**
 * Badry's latest push in the last 24h. A GitHub webhook pushes changes over
 * the status socket within seconds; polling is only the fallback.
 */
export const useNowCoding = (): Coding | null => {
  const { data, mutate } = useSWR("/api/now-coding", fetcher, {
    refreshInterval: 60_000,
    revalidateOnFocus: true,
    dedupingInterval: 15_000,
  });
  useEffect(
    () =>
      subscribeStatus({
        onEvent: (event) => {
          if (event.type === "coding") void mutate(event.data, { revalidate: false });
        },
        onOpen: () => void mutate(),
      }),
    [mutate],
  );
  return data?.isCoding ? data : null;
};

/** Current time, ticking every minute so "12m" labels stay fresh. */
export const useMinuteClock = () => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
};

/** "now", "12m", "3h" */
export const shortAgo = (iso: string, now: number) => {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  return `${Math.round(minutes / 60)}h`;
};

/** "12 min. ago" / "12 mnt lalu", in the page's locale. */
export const longAgo = (iso: string, now: number, locale: string) => {
  const minutes = Math.round((Date.parse(iso) - now) / 60_000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "narrow" });
  return Math.abs(minutes) < 60 ? rtf.format(minutes, "minute") : rtf.format(Math.round(minutes / 60), "hour");
};
