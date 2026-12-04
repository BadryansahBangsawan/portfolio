import "server-only";

import { and, count, desc, eq, gte, lt } from "drizzle-orm";

import { getDb, schema } from "@/server/db";
import { getTraffic, type TrafficDay } from "@/server/integrations/cf-analytics";
import { getNowPlaying } from "@/server/integrations/spotify";

const DAY = 86_400_000;
const since = (days: number) => new Date(Date.now() - days * DAY);
const delta = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 100) : null);
const sum = (rows: TrafficDay[], key: keyof Omit<TrafficDay, "date">) => rows.reduce((n, r) => n + r[key], 0);

export type Attention = { kind: "github" | "inbox" | "chat" | "spotify" | "story"; title: string; sub: string; href: string; action: string };

export const getOverview = async (range: 7 | 14 | 30) => {
  const db = getDb();
  const [traffic, traffic14, chatTotal, flagged, unread, talk30, talkPrev, story, projects, careers, education, social, activity, latestInbox, spotify, githubDrafts] =
    await Promise.all([
      getTraffic(range),
      getTraffic(14),
      db.select({ n: count() }).from(schema.chatMessages).where(eq(schema.chatMessages.status, "visible")),
      db.select({ n: count() }).from(schema.chatMessages).where(eq(schema.chatMessages.status, "flagged")),
      db.select({ n: count() }).from(schema.inboxMessages).where(eq(schema.inboxMessages.status, "unread")),
      db.select({ n: count() }).from(schema.smartTalkLogs).where(gte(schema.smartTalkLogs.createdAt, since(30))),
      db
        .select({ n: count() })
        .from(schema.smartTalkLogs)
        .where(and(gte(schema.smartTalkLogs.createdAt, since(60)), lt(schema.smartTalkLogs.createdAt, since(30)))),
      db.select({ locale: schema.storyBlocks.locale, n: count() }).from(schema.storyBlocks).groupBy(schema.storyBlocks.locale),
      db
        .select({ visible: schema.projects.isVisible, featured: schema.projects.isFeatured })
        .from(schema.projects),
      db.select({ n: count() }).from(schema.careers),
      db.select({ n: count() }).from(schema.education),
      db.select({ n: count() }).from(schema.socialLinks).where(eq(schema.socialLinks.isVisible, true)),
      db.select().from(schema.activityLog).orderBy(desc(schema.activityLog.createdAt)).limit(6),
      db.query.inboxMessages.findFirst({
        where: eq(schema.inboxMessages.status, "unread"),
        orderBy: desc(schema.inboxMessages.createdAt),
      }),
      getNowPlaying(),
      // Drafts the hourly GitHub import created and nobody has published or deleted yet.
      db
        .select({ title: schema.projects.title })
        .from(schema.githubImports)
        .innerJoin(schema.projects, eq(schema.githubImports.projectId, schema.projects.id))
        .where(eq(schema.projects.isDraft, true))
        .orderBy(desc(schema.githubImports.importedAt)),
    ]);

  const week = traffic14?.slice(7) ?? null;
  const prevWeek = traffic14?.slice(0, 7) ?? null;
  const storyEn = story.find((s) => s.locale === "en")?.n ?? 0;
  const storyId = story.find((s) => s.locale === "id")?.n ?? 0;

  const attention: Attention[] = [];
  if (githubDrafts.length)
    attention.push({
      kind: "github",
      title: `${githubDrafts.length} new ${githubDrafts.length === 1 ? "project" : "projects"} from GitHub`,
      sub: githubDrafts.slice(0, 2).map((d) => d.title).join(" · "),
      href: "/admin/projects?filter=drafts",
      action: "Review →",
    });
  if (unread[0].n)
    attention.push({
      kind: "inbox",
      title: `${unread[0].n} unread contact ${unread[0].n === 1 ? "message" : "messages"}`,
      sub: latestInbox ? `Latest from ${latestInbox.name}` : "Contact form",
      href: "/admin/inbox",
      action: "Open →",
    });
  if (flagged[0].n)
    attention.push({
      kind: "chat",
      title: `${flagged[0].n} flagged chat ${flagged[0].n === 1 ? "message" : "messages"}`,
      sub: "Auto-flagged by the word filter",
      href: "/admin/chat?filter=flagged",
      action: "Review →",
    });
  if (!spotify.ok)
    attention.push({ kind: "spotify", title: "Spotify isn't connected", sub: spotify.message, href: "/admin/integrations", action: "Reconnect →" });
  if (storyEn !== storyId)
    attention.push({
      kind: "story",
      title: `${Math.abs(storyEn - storyId)} story ${Math.abs(storyEn - storyId) === 1 ? "paragraph" : "paragraphs"} missing ${storyEn > storyId ? "ID" : "EN"}`,
      sub: "About → Story",
      href: "/admin/about?tab=story",
      action: "Translate →",
    });

  return {
    traffic,
    kpis: {
      visitors: week ? { value: sum(week, "visits"), delta: delta(sum(week, "visits"), sum(prevWeek!, "visits")) } : null,
      pageViews: week ? { value: sum(week, "pageViews"), delta: delta(sum(week, "pageViews"), sum(prevWeek!, "pageViews")) } : null,
      chat: { value: chatTotal[0].n, flagged: flagged[0].n },
      smartTalk: { value: talk30[0].n, delta: delta(talk30[0].n, talkPrev[0].n) },
      inbox: { value: unread[0].n },
    },
    attention,
    activity,
    health: {
      projects: { visible: projects.filter((p) => p.visible).length, featured: projects.filter((p) => p.featured).length },
      story: { en: storyEn, id: storyId },
      careers: careers[0].n,
      education: education[0].n,
      social: social[0].n,
    },
  };
};

