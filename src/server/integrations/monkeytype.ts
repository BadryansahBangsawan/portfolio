import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { cached } from "@/server/cache";

export const MONKEYTYPE_USERNAME = "badryansah99";

type PersonalBest = { wpm: number; acc: number; language: string; timestamp: number };

export type MonkeytypeBest = { mode: string; wpm: number; acc: number; rank: number | null };

export type Monkeytype = {
  name: string;
  joinedAt: number;
  streak: number;
  maxStreak: number;
  testsStarted: number;
  testsCompleted: number;
  timeTypingSeconds: number;
  /** Best result per time mode (15s, 60s…) that has a personal best. */
  bests: MonkeytypeBest[];
  /** Headline result: 15s if present, otherwise the fastest recorded mode. */
  top: MonkeytypeBest | null;
};

type ProfileResponse = {
  data?: {
    name: string;
    addedAt: number;
    streak: number;
    maxStreak: number;
    typingStats: { startedTests: number; completedTests: number; timeTyping: number };
    personalBests: { time?: Record<string, PersonalBest[]> };
    allTimeLbs?: { time?: Record<string, Record<string, { rank?: number }>> };
  };
};

/** Public profile + personal bests, cached for 10 minutes. */
export const getMonkeytype = (): Promise<Monkeytype | null> =>
  cached("monkeytype:profile", 600, async () => {
    const key = getCloudflareContext().env.MONKEYTYPE_API_KEY;
    const res = await fetch(
      `https://api.monkeytype.com/users/${MONKEYTYPE_USERNAME}/profile`,
      { headers: key ? { Authorization: `ApeKey ${key}` } : {} },
    );
    if (!res.ok) throw new Error(`Monkeytype ${res.status}`);
    const p = ((await res.json()) as ProfileResponse).data;
    if (!p) throw new Error("Monkeytype profile missing");

    const bests = Object.entries(p.personalBests.time ?? {})
      .map(([seconds, runs]) => {
        const best = runs.filter((r) => r.language.startsWith("english")).sort((a, b) => b.wpm - a.wpm)[0];
        if (!best) return null;
        return {
          mode: `${seconds}s`,
          wpm: Math.round(best.wpm),
          acc: Math.round(best.acc),
          rank: p.allTimeLbs?.time?.[seconds]?.english?.rank ?? null,
        };
      })
      .filter((b): b is MonkeytypeBest => b !== null)
      .sort((a, b) => parseInt(a.mode) - parseInt(b.mode));

    return {
      name: p.name,
      joinedAt: p.addedAt,
      streak: p.streak,
      maxStreak: p.maxStreak,
      testsStarted: p.typingStats.startedTests,
      testsCompleted: p.typingStats.completedTests,
      timeTypingSeconds: Math.round(p.typingStats.timeTyping),
      bests,
      top: bests.find((b) => b.mode === "15s") ?? [...bests].sort((a, b) => b.wpm - a.wpm)[0] ?? null,
    };
  }).catch(() => null);
