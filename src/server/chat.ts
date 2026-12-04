import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, count, desc, eq, inArray, isNotNull } from "drizzle-orm";

import { logActivity } from "@/server/activity";
import { safeAvatar } from "@/lib/chat";
import type { SessionUser } from "@/server/auth/session";
import { getDb, schema } from "@/server/db";
import { completeChat } from "@/server/integrations/ai";
import { renderEmail, sendEmail } from "@/server/integrations/email";
import { rateLimit } from "@/server/security";
import { getSetting } from "@/server/settings";
import { buildMessages } from "@/server/smart-talk";

const BOT = { name: "CS Bot", email: "cs-bot@badryansahbangsawan.my.id" };
const CS_MENTION = /(^|\s)@cs\b/i;

export type Reaction = { emoji: string; count: number };

/** What the public chat sees: never the author's email. */
export type ChatMessage = {
  id: string;
  name: string;
  image: string | null;
  message: string;
  replyTo: { id: string | null; name: string; excerpt: string | null } | null;
  isAuthor: boolean;
  isBot: boolean;
  isPinned: boolean;
  createdAt: number;
  reactions: Reaction[];
  /** True when the current viewer wrote it (lets them delete it). */
  mine?: boolean;
  /** Emojis the current viewer reacted with. */
  myReactions?: string[];
};

/** Realtime events fanned out by the ChatRoom Durable Object. */
export type ChatEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "update"; message: ChatMessage }
  | { type: "delete"; id: string }
  | { type: "reactions"; id: string; reactions: Reaction[] };

type Row = typeof schema.chatMessages.$inferSelect;

const excerpt = (text: string) => (text.length > 60 ? `${text.slice(0, 57)}…` : text);

/** The room shows plain text: drop Markdown emphasis/headings the model may add. */
const plain = (text: string) =>
  text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .trim();

const reactionsFor = async (ids: string[]) => {
  if (!ids.length) return new Map<string, { emoji: string; email: string }[]>();
  const rows = await getDb()
    .select({ messageId: schema.chatReactions.messageId, emoji: schema.chatReactions.emoji, email: schema.chatReactions.email })
    .from(schema.chatReactions)
    .where(inArray(schema.chatReactions.messageId, ids));
  const map = new Map<string, { emoji: string; email: string }[]>();
  for (const r of rows) map.set(r.messageId, [...(map.get(r.messageId) ?? []), r]);
  return map;
};

const summarise = (list: { emoji: string }[] = []): Reaction[] => {
  const counts = new Map<string, number>();
  for (const r of list) counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1);
  return [...counts].map(([emoji, n]) => ({ emoji, count: n }));
};

const toDto = (row: Row, reactions: { emoji: string; email: string }[] = [], viewer?: string | null): ChatMessage => ({
  id: row.id,
  name: row.name,
  image: safeAvatar(row.image),
  message: row.message,
  replyTo: row.replyToName ? { id: row.replyToId, name: row.replyToName, excerpt: row.replyToExcerpt } : null,
  isAuthor: row.isAuthor,
  isBot: row.isBot,
  isPinned: row.isPinned,
  createdAt: row.createdAt.getTime(),
  reactions: summarise(reactions),
  ...(viewer
    ? { mine: row.email === viewer, myReactions: reactions.filter((r) => r.email === viewer).map((r) => r.emoji) }
    : {}),
});

/** Sends an event to every connected socket (no-op where the DO is absent, e.g. next dev). */
export const broadcast = async (event: ChatEvent) => {
  const { env } = getCloudflareContext();
  // Absent under `next dev`, where the DO lives only in the built worker.
  const ns = env.CHAT_ROOM as typeof env.CHAT_ROOM | undefined;
  if (!ns) return;
  try {
    await ns.get(ns.idFromName("global")).broadcast(event);
  } catch (error) {
    console.error("[chat] broadcast failed", error);
  }
};

/** Latest visible messages (oldest first) plus totals for the room header. */
export const listMessages = async (viewer?: string | null, limit = 120) => {
  const db = getDb();
  const visible = eq(schema.chatMessages.status, "visible");
  const [rows, [{ total }]] = await Promise.all([
    db.select().from(schema.chatMessages).where(visible).orderBy(desc(schema.chatMessages.createdAt)).limit(limit),
    db.select({ total: count() }).from(schema.chatMessages).where(visible),
  ]);
  rows.reverse();
  const reactions = await reactionsFor(rows.map((r) => r.id));
  return { messages: rows.map((r) => toDto(r, reactions.get(r.id), viewer)), total };
};

export class ChatError extends Error {
  constructor(public code: "closed" | "blocked" | "rate_limited" | "not_found" | "forbidden") {
    super(code);
  }
}

const isBlocked = async (email: string) =>
  !!(await getDb().query.chatBlocks.findFirst({ where: eq(schema.chatBlocks.email, email) }));

/** Saves a message from a signed-in visitor (or the owner) and broadcasts it. */
export const createMessage = async (user: SessionUser, text: string, replyToId?: string | null) => {
  const [settings, blocked] = await Promise.all([getSetting("chat"), isBlocked(user.email)]);
  if (!settings.roomOpen && !user.isAdmin) throw new ChatError("closed");
  if (blocked) throw new ChatError("blocked");

  const db = getDb();
  const parent = replyToId
    ? // Only a visible message can be quoted, or a reply would republish hidden text.
      await db.query.chatMessages.findFirst({ where: and(eq(schema.chatMessages.id, replyToId), eq(schema.chatMessages.status, "visible")) })
    : null;
  const lower = text.toLowerCase();
  const flagged = !user.isAdmin && settings.wordFilter.some((w) => w && lower.includes(w.toLowerCase()));

  const [row] = await db
    .insert(schema.chatMessages)
    .values({
      id: crypto.randomUUID(),
      userId: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      message: text,
      replyToId: parent?.id ?? null,
      replyToName: parent?.name ?? null,
      replyToExcerpt: parent ? excerpt(parent.message) : null,
      isAuthor: user.isAdmin,
      status: flagged ? "flagged" : "visible",
      flagReason: flagged ? "word filter" : null,
    })
    .returning();

  const message = toDto(row, [], user.email);
  const { ctx, env } = getCloudflareContext();
  if (!flagged) {
    ctx.waitUntil(broadcast({ type: "message", message: { ...message, mine: undefined, myReactions: undefined } }));
    ctx.waitUntil(logActivity(user.name, "New chat message", excerpt(text)));
    // Tell the person being replied to (not bots, not yourself), at most a few times a minute.
    if (
      parent &&
      !parent.isBot &&
      parent.email !== user.email &&
      parent.email.includes("@") &&
      (await rateLimit("CONTACT_LIMITER", `reply-mail:${parent.email}`))
    ) {
      ctx.waitUntil(
        sendEmail({
          to: parent.email,
          subject: `${user.name} replied to you in the chat room`,
          text: `${user.name} replied to your message:\n\n"${text}"\n\nOpen the conversation: ${env.SITE_URL}/en/chat`,
          html: renderEmail({
            heading: `${user.name} replied to you`,
            intro: `Your message: “${excerpt(parent.message)}”`,
            quote: text,
            cta: { label: "Open chat room", href: `${env.SITE_URL}/en/chat` },
          }),
        }),
      );
    }
    if (settings.botEnabled && CS_MENTION.test(text)) ctx.waitUntil(answerAsBot(row));
  } else {
    ctx.waitUntil(logActivity("Chat filter", "Flagged chat message", `${user.name}: ${excerpt(text)}`));
  }
  return message;
};

/** "@cs …" → Smart Talk answers in the room as the CS bot. */
const answerAsBot = async (question: Row) => {
  try {
    const prompt = question.message.replace(CS_MENTION, " ").trim() || question.message;
    const answer = await completeChat(
      [
        ...(await buildMessages([{ role: "user", content: prompt }])),
        { role: "system", content: "You are replying inside a public chat room. Plain text, at most 3 sentences." },
      ],
      { maxTokens: 300 },
    );
    const [row] = await getDb()
      .insert(schema.chatMessages)
      .values({
        id: crypto.randomUUID(),
        name: BOT.name,
        email: BOT.email,
        message: plain(answer),
        replyToId: question.id,
        replyToName: question.name,
        replyToExcerpt: excerpt(question.message),
        isBot: true,
      })
      .returning();
    await getDb().insert(schema.smartTalkLogs).values({ sessionId: `chat:${question.id}`, question: prompt, answer, source: "chat-bot" });
    await broadcast({ type: "message", message: toDto(row) });
  } catch (error) {
    console.error("[chat] bot failed", error);
  }
};

/**
 * Drops the quoted excerpt from replies to messages that were deleted or
 * hidden, and pushes the updated replies to live visitors.
 */
export const clearReplyExcerpts = async (ids: string[]) => {
  if (!ids.length) return;
  const m = schema.chatMessages;
  const rows = await getDb()
    .update(m)
    .set({ replyToExcerpt: null })
    .where(and(inArray(m.replyToId, ids), isNotNull(m.replyToExcerpt)))
    .returning();
  const visible = rows.filter((r) => r.status === "visible");
  const reactions = await reactionsFor(visible.map((r) => r.id));
  for (const r of visible) await broadcast({ type: "update", message: toDto(r, reactions.get(r.id)) });
};

/** Deletes a message: its author, or any admin. */
export const deleteMessage = async (user: SessionUser, id: string) => {
  const db = getDb();
  const row = await db.query.chatMessages.findFirst({ where: eq(schema.chatMessages.id, id) });
  if (!row) throw new ChatError("not_found");
  if (row.email !== user.email && !user.isAdmin) throw new ChatError("forbidden");
  await db.delete(schema.chatMessages).where(eq(schema.chatMessages.id, id));
  await broadcast({ type: "delete", id });
  await clearReplyExcerpts([id]);
};

/** Toggles one emoji reaction for the signed-in user. */
export const toggleReaction = async (user: SessionUser, id: string, emoji: string) => {
  const db = getDb();
  const exists = await db.query.chatMessages.findFirst({
    where: and(eq(schema.chatMessages.id, id), eq(schema.chatMessages.status, "visible")),
    columns: { id: true },
  });
  if (!exists) throw new ChatError("not_found");
  const key = and(
    eq(schema.chatReactions.messageId, id),
    eq(schema.chatReactions.email, user.email),
    eq(schema.chatReactions.emoji, emoji),
  );
  const had = await db.query.chatReactions.findFirst({ where: key });
  if (had) await db.delete(schema.chatReactions).where(key);
  else await db.insert(schema.chatReactions).values({ messageId: id, email: user.email, emoji });

  const all = (await reactionsFor([id])).get(id) ?? [];
  const reactions = summarise(all);
  await broadcast({ type: "reactions", id, reactions });
  return { reactions, myReactions: all.filter((r) => r.email === user.email).map((r) => r.emoji) };
};

