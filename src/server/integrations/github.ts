import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { githubToken } from "@/lib/env";
import { cached } from "@/server/cache";

export const GITHUB_USERNAME = "BadryansahBangsawan";

export type ContributionDay = { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 };

export type Contributions = {
  total: number;
  /** 53 columns of 7 days (Sunday first), oldest week first. */
  weeks: ContributionDay[][];
  thisWeek: number;
  best: number;
  average: number;
};

const LEVEL: Record<string, ContributionDay["level"]> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}`;

type GraphQLResult = {
  data?: {
    user: {
      contributionsCollection: {
        contributionCalendar: {
          totalContributions: number;
          weeks: {
            contributionDays: { date: string; contributionCount: number; contributionLevel: string }[];
          }[];
        };
      };
    } | null;
  };
  errors?: { message: string }[];
};

const summarise = (total: number, weeks: ContributionDay[][]): Contributions => {
  const days = weeks.flat();
  const lastWeek = weeks.at(-1) ?? [];
  const active = days.filter((d) => d.count > 0);
  return {
    total,
    weeks,
    thisWeek: lastWeek.reduce((sum, d) => sum + d.count, 0),
    best: days.reduce((max, d) => Math.max(max, d.count), 0),
    average: active.length ? Math.round((total / days.length) * 10) / 10 : 0,
  };
};

const fromGraphQL = async (token: string) => {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "badryansahbangsawan.my.id",
    },
    body: JSON.stringify({ query: QUERY, variables: { login: GITHUB_USERNAME } }),
  });
  const json = (await res.json()) as GraphQLResult;
  const calendar = json.data?.user?.contributionsCollection.contributionCalendar;
  if (!res.ok || !calendar) {
    throw new Error(json.errors?.[0]?.message ?? `GitHub GraphQL ${res.status}`);
  }
  return summarise(
    calendar.totalContributions,
    calendar.weeks.map((w) =>
      w.contributionDays.map((d) => ({
        date: d.date,
        count: d.contributionCount,
        level: LEVEL[d.contributionLevel] ?? 0,
      })),
    ),
  );
};

/** Token-free fallback: the public contributions calendar fragment. */
const fromPublicCalendar = async () => {
  const res = await fetch(`https://github.com/users/${GITHUB_USERNAME}/contributions`, {
    headers: { "User-Agent": "badryansahbangsawan.my.id" },
  });
  if (!res.ok) throw new Error(`GitHub calendar ${res.status}`);
  const html = await res.text();

  const counts = new Map<string, number>();
  for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const n = /^(\d[\d,]*)/.exec(m[2]);
    counts.set(m[1], n ? Number(n[1].replace(/,/g, "")) : 0);
  }
  const days: ContributionDay[] = [];
  for (const m of html.matchAll(/<td[^>]*data-date="([^"]+)"[^>]*id="([^"]+)"[^>]*data-level="(\d)"[^>]*>/g)) {
    days.push({
      date: m[1],
      count: counts.get(m[2]) ?? 0,
      level: Number(m[3]) as ContributionDay["level"],
    });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const weeks: ContributionDay[][] = [];
  for (const day of days) {
    if (!weeks.length || new Date(`${day.date}T00:00:00Z`).getUTCDay() === 0) weeks.push([]);
    weeks.at(-1)!.push(day);
  }
  const total = days.reduce((sum, d) => sum + d.count, 0);
  return summarise(total, weeks);
};

/** Last-year contribution calendar, cached for 30 minutes. */
export const getContributions = (): Promise<Contributions | null> =>
  cached("github:contributions", 1800, async () => {
    const token = githubToken(getCloudflareContext().env);
    try {
      return token ? await fromGraphQL(token) : await fromPublicCalendar();
    } catch {
      return token ? await fromPublicCalendar() : null;
    }
  }).catch(() => null);
