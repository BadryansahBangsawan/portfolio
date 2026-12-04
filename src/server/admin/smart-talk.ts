import "server-only";

import { and, avg, count, desc, eq, gte, isNull, sql } from "drizzle-orm";

import { getDb, schema } from "@/server/db";
import { completeChat } from "@/server/integrations/ai";
import { getPublishedProjects } from "@/server/queries/projects";
import { getSocialLinks } from "@/server/queries/social";
import { getSetting, setSetting, type Settings } from "@/server/settings";
import { buildMessages } from "@/server/smart-talk";

const since = (days: number) => new Date(Date.now() - days * 86_400_000);

export const smartTalkStats = async () => {
  const l = schema.smartTalkLogs;
  const db = getDb();
  const recent = gte(l.createdAt, since(30));
  const [[chats], [latency], [up], [down], [unanswered]] = await Promise.all([
    db.select({ n: count() }).from(l).where(recent),
    db.select({ ms: avg(l.latencyMs) }).from(l).where(and(recent, sql`${l.latencyMs} is not null`)),
    db.select({ n: count() }).from(l).where(and(recent, eq(l.feedback, 1))),
    db.select({ n: count() }).from(l).where(and(recent, eq(l.feedback, -1))),
    db.select({ n: count() }).from(l).where(and(recent, isNull(l.answer))),
  ]);
  return {
    chats: chats.n,
    avgResponseMs: latency.ms ? Math.round(Number(latency.ms)) : null,
    helpful: up.n + down.n ? Math.round((up.n / (up.n + down.n)) * 100) : null,
    unanswered: unanswered.n,
  };
};

export const listSmartTalkLogs = async (limit = 50) =>
  getDb().select().from(schema.smartTalkLogs).orderBy(desc(schema.smartTalkLogs.createdAt)).limit(limit);

/** What the AI currently knows, for the "Knowledge sources" panel. */
export const knowledgeSummary = async () => {
  const db = getDb();
  const [projects, [careers], [education], [story], links, about] = await Promise.all([
    getPublishedProjects(),
    db.select({ n: count() }).from(schema.careers).where(eq(schema.careers.isVisible, true)),
    db.select({ n: count() }).from(schema.education).where(eq(schema.education.isVisible, true)),
    db.select({ n: count() }).from(schema.storyBlocks).where(eq(schema.storyBlocks.locale, "en")),
    getSocialLinks(),
    getSetting("about"),
  ]);
  return {
    projects: projects.length,
    about: careers.n + education.n + story.n,
    links: links.length,
    resume: about.resumeUrl,
  };
};

export const saveSmartTalk = async (settings: Settings<"smartTalk">) => setSetting("smartTalk", settings);

/** Answers one question with the given (possibly unsaved) settings. */
export const playground = async (question: string, draft: Partial<Settings<"smartTalk">>) => {
  const started = Date.now();
  const answer = await completeChat(await buildMessages([{ role: "user", content: question }], draft), {
    model: draft.model || undefined,
    temperature: draft.temperature,
    maxTokens: Math.round((draft.maxWords ?? 120) * 3),
  });
  await getDb().insert(schema.smartTalkLogs).values({ sessionId: "admin-playground", question, answer, latencyMs: Date.now() - started, source: "playground" });
  return { answer, latencyMs: Date.now() - started };
};
