import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { cached } from "@/server/cache";

export type TrafficDay = { date: string; pageViews: number; visits: number };

const QUERY = `query($accountTag: string!, $siteTag: string!, $start: Time!, $end: Time!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      rumPageloadEventsAdaptiveGroups(
        limit: 100
        filter: { siteTag: $siteTag, datetime_geq: $start, datetime_leq: $end }
        orderBy: [date_ASC]
      ) {
        count
        sum { visits }
        dimensions { date }
      }
    }
  }
}`;

export const analyticsConfigured = () => {
  const { env } = getCloudflareContext();
  return !!(env.CF_ANALYTICS_TOKEN && env.CF_ACCOUNT_ID && env.CF_WEB_ANALYTICS_SITE_TAG);
};

/**
 * Daily page views and visits from Cloudflare Web Analytics (RUM, sampled)
 * for the last `days` days, zero-filled. Null when not configured or failing.
 * Cached for 10 minutes.
 */
export const getTraffic = (days: number): Promise<TrafficDay[] | null> =>
  cached(`cf-analytics:${days}`, 600, async () => {
    const { env } = getCloudflareContext();
    if (!analyticsConfigured()) return null;
    const end = new Date();
    const start = new Date(end.getTime() - days * 86_400_000);
    const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        query: QUERY,
        variables: {
          accountTag: env.CF_ACCOUNT_ID,
          siteTag: env.CF_WEB_ANALYTICS_SITE_TAG,
          start: start.toISOString(),
          end: end.toISOString(),
        },
      }),
    });
    const json = (await res.json()) as {
      data?: { viewer: { accounts: { rumPageloadEventsAdaptiveGroups: { count: number; sum: { visits: number }; dimensions: { date: string } }[] }[] } };
      errors?: { message: string }[] | null;
    };
    if (!res.ok || json.errors?.length) throw new Error(json.errors?.[0]?.message ?? `CF analytics ${res.status}`);
    const rows = json.data?.viewer.accounts[0]?.rumPageloadEventsAdaptiveGroups ?? [];
    const byDate = new Map(rows.map((r) => [r.dimensions.date, r]));
    return Array.from({ length: days }, (_, i) => {
      const date = new Date(end.getTime() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
      const row = byDate.get(date);
      return { date, pageViews: row?.count ?? 0, visits: row?.sum.visits ?? 0 };
    });
  }).catch((error) => {
    console.error("[cf-analytics]", error);
    return null;
  });
