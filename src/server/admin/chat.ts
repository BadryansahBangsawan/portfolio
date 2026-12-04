import "server-only";

import { and, count, desc, eq, inArray, like, min, ne, or } from "drizzle-orm";

import { safeAvatar } from "@/lib/chat";
import type { SessionUser } from "@/server/auth/session";
import { broadcast, clearReplyExcerpts, createMessage, deleteMessage } from "@/server/chat";
import { getDb, schema } from "@/server/db";
import { getSetting, setSetting } from "@/server/settings";

export type ChatFilter = "all" | "flagged" | "pinned" | "hidden";
type Row = typeof schema.chatMessages.$inferSelect;

/** Public DTO for broadcasting a moderation change (no email). */
const publicDto = (row: Row) => ({
  id: row.id,
  name: row.name,
  image: safeAvatar(row.image),
  message: row.message,
  replyTo: row.replyToName ? { id: row.replyToId, name: row.replyToName, excerpt: row.replyToExcerpt } : null,
  isAuthor: row.isAuthor,
  isBot: row.isBot,
  isPinned: row.isPinned,
  createdAt: row.createdAt.getTime(),
  reactions: [],
});

export const listChatAdmin = async ({ filter = "all", query }: { filter?: ChatFilter; query?: string } = {}) => {
  const m = schema.chatMessages;
  const db = getDb();
  const where = and(
    filter === "flagged" ? eq(m.status, "flagged") : undefined,
    filter === "hidden" ? eq(m.status, "hidden") : undefined,
    filter === "pinned" ? eq(m.isPinned, true) : undefined,
    query ? or(like(m.message, `%${query}%`), like(m.name, `%${query}%`), like(m.email, `%${query}%`)) : undefined,
  );
  const rows = await db.select().from(m).where(where).orderBy(desc(m.createdAt)).limit(200);
  // Which messages already have an author reply (shown as REPLIED).
  const ids = rows.map((r) => r.id);
  const replied = ids.length
    ? new Set(
        (
          await db
            .select({ id: m.replyToId })
            .from(m)
            .where(and(inArray(m.replyToId, ids), eq(m.isAuthor, true)))
        ).map((r) => r.id),
      )
    : new Set<string | null>();
  return rows.map((r) => ({ ...r, image: safeAvatar(r.image), replied: replied.has(r.id) }));
};
export type AdminChatMessage = Awaited<ReturnType<typeof listChatAdmin>>[number];

export const chatAdminCounts = async () => {
  const m = schema.chatMessages;
  const db = getDb();
  const [[all], [flagged], [pinned], [hidden], [blocked]] = await Promise.all([
    db.select({ n: count() }).from(m),
    db.select({ n: count() }).from(m).where(eq(m.status, "flagged")),
    db.select({ n: count() }).from(m).where(eq(m.isPinned, true)),
    db.select({ n: count() }).from(m).where(eq(m.status, "hidden")),
    db.select({ n: count() }).from(schema.chatBlocks),
  ]);
  return { all: all.n, flagged: flagged.n, pinned: pinned.n, hidden: hidden.n, blocked: blocked.n };
};

export const chatUserStats = async (email: string) => {
  const m = schema.chatMessages;
  const db = getDb();
  const [[stats], [flags], block] = await Promise.all([
    db.select({ n: count(), first: min(m.createdAt) }).from(m).where(eq(m.email, email)),
    db.select({ n: count() }).from(m).where(and(eq(m.email, email), eq(m.status, "flagged"))),
    db.query.chatBlocks.findFirst({ where: eq(schema.chatBlocks.email, email) }),
  ]);
  return { messages: stats.n, firstSeen: stats.first, flagged: flags.n, blocked: !!block };
};

export const listBlocks = async () => getDb().select().from(schema.chatBlocks).orderBy(desc(schema.chatBlocks.createdAt));

const getRow = async (id: string) => {
  const row = await getDb().query.chatMessages.findFirst({ where: eq(schema.chatMessages.id, id) });
  if (!row) throw new Error("Message not found");
  return row;
};

/** Show (approve), hide or flag a message; visibility changes reach live visitors. */
export const setMessageStatus = async (id: string, status: "visible" | "hidden" | "flagged") => {
  const before = await getRow(id);
  const [row] = await getDb()
    .update(schema.chatMessages)
    .set({ status, flagReason: status === "flagged" ? (before.flagReason ?? "manual") : null })
    .where(eq(schema.chatMessages.id, id))
    .returning();
  if (status === "visible" && before.status !== "visible") await broadcast({ type: "message", message: publicDto(row) });
  if (status !== "visible" && before.status === "visible") {
    await broadcast({ type: "delete", id });
    await clearReplyExcerpts([id]);
  }
  return row;
};

/** One pinned message at a time: pinning unpins the rest. */
export const setPinned = async (id: string, pinned: boolean) => {
  const db = getDb();
  if (pinned) {
    const others = await db.select().from(schema.chatMessages).where(and(eq(schema.chatMessages.isPinned, true), ne(schema.chatMessages.id, id)));
    if (others.length) {
      await db.update(schema.chatMessages).set({ isPinned: false }).where(inArray(schema.chatMessages.id, others.map((o) => o.id)));
      // Visitors never received hidden or flagged messages, so don't send them now.
      for (const o of others) if (o.status === "visible") await broadcast({ type: "update", message: publicDto({ ...o, isPinned: false }) });
    }
  }
  const [row] = await db.update(schema.chatMessages).set({ isPinned: pinned }).where(eq(schema.chatMessages.id, id)).returning();
  if (!row) throw new Error("Message not found");
  if (row.status === "visible") await broadcast({ type: "update", message: publicDto(row) });
  return row;
};

export const moderateDelete = (admin: SessionUser, id: string) => deleteMessage(admin, id);

/**
 * Blocks an email from posting and signs them out everywhere; optionally
 * hides everything they posted.
 */
export const blockUser = async (email: string, blockedBy: string, { reason, hideMessages = false }: { reason?: string; hideMessages?: boolean } = {}) => {
  const db = getDb();
  const lower = email.toLowerCase();
  await db.insert(schema.chatBlocks).values({ email: lower, reason: reason ?? null, blockedBy }).onConflictDoNothing();
  const user = await db.query.user.findFirst({ where: eq(schema.user.email, lower) });
  if (user) await db.delete(schema.session).where(eq(schema.session.userId, user.id));
  if (hideMessages) {
    const visible = await db
      .select({ id: schema.chatMessages.id })
      .from(schema.chatMessages)
      .where(and(eq(schema.chatMessages.email, lower), eq(schema.chatMessages.status, "visible")));
    if (visible.length) {
      await db.update(schema.chatMessages).set({ status: "hidden" }).where(inArray(schema.chatMessages.id, visible.map((v) => v.id)));
      for (const v of visible) await broadcast({ type: "delete", id: v.id });
      await clearReplyExcerpts(visible.map((v) => v.id));
    }
  }
};

export const unblockUser = async (email: string) => {
  await getDb().delete(schema.chatBlocks).where(eq(schema.chatBlocks.email, email.toLowerCase()));
};

/** Posts as the site owner (AUTHOR badge), optionally as a reply. */
export const replyAsAuthor = async (admin: SessionUser, text: string, replyToId?: string | null) => createMessage(admin, text, replyToId);

export const saveChatSettings = async (patch: Partial<{ roomOpen: boolean; wordFilter: string[]; botEnabled: boolean }>) => {
  const current = await getSetting("chat");
  return setSetting("chat", {
    ...current,
    ...patch,
    wordFilter: (patch.wordFilter ?? current.wordFilter).map((w) => w.trim().toLowerCase()).filter(Boolean),
  });
};
