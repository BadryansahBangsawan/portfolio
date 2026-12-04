import "server-only";

import { and, asc, count, desc, eq, inArray, like, ne, or } from "drizzle-orm";

import { getDb, schema } from "@/server/db";
import { renderEmail, sendEmail } from "@/server/integrations/email";
import { getSetting } from "@/server/settings";

export type InboxFilter = "unread" | "all" | "archived";

export const listInbox = async ({ filter = "unread", query }: { filter?: InboxFilter; query?: string } = {}) => {
  const m = schema.inboxMessages;
  const where = and(
    filter === "unread" ? eq(m.status, "unread") : filter === "archived" ? eq(m.status, "archived") : ne(m.status, "archived"),
    query ? or(like(m.name, `%${query}%`), like(m.email, `%${query}%`), like(m.subject, `%${query}%`), like(m.message, `%${query}%`)) : undefined,
  );
  return getDb().select().from(m).where(where).orderBy(desc(m.createdAt)).limit(200);
};
export type InboxMessage = Awaited<ReturnType<typeof listInbox>>[number];

export const inboxCounts = async () => {
  const m = schema.inboxMessages;
  const db = getDb();
  const [[unread], [all], [archived]] = await Promise.all([
    db.select({ n: count() }).from(m).where(eq(m.status, "unread")),
    db.select({ n: count() }).from(m).where(ne(m.status, "archived")),
    db.select({ n: count() }).from(m).where(eq(m.status, "archived")),
  ]);
  return { unread: unread.n, all: all.n, archived: archived.n };
};

export const getThread = async (id: number) => {
  const db = getDb();
  const message = await db.query.inboxMessages.findFirst({ where: eq(schema.inboxMessages.id, id) });
  if (!message) return null;
  const replies = await db.select().from(schema.inboxReplies).where(eq(schema.inboxReplies.inboxId, id)).orderBy(asc(schema.inboxReplies.createdAt));
  return { message, replies };
};

export const setInboxStatus = async (ids: number[], status: "unread" | "read" | "archived") => {
  if (!ids.length) return;
  await getDb().update(schema.inboxMessages).set({ status }).where(inArray(schema.inboxMessages.id, ids));
};

export const deleteInbox = async (id: number) => {
  await getDb().delete(schema.inboxMessages).where(eq(schema.inboxMessages.id, id));
};

/**
 * Emails a reply to the sender through Cloudflare Email Service (Reply-To is
 * the owner's mailbox, so their answer lands in Gmail) and records it.
 */
export const replyToInbox = async (id: number, body: string, sentBy: string) => {
  const db = getDb();
  const message = await db.query.inboxMessages.findFirst({ where: eq(schema.inboxMessages.id, id) });
  if (!message) throw new Error("Message not found");
  if (!message.email.includes("@")) throw new Error("This message has no email address to reply to");
  const profile = await getSetting("profile");
  const subject = `Re: ${message.subject ?? "your message"}`;
  const sent = await sendEmail({
    to: message.email,
    replyTo: profile.email,
    subject,
    text: `${body}\n\n— ${profile.firstName} ${profile.lastName}\n\nOn ${message.createdAt.toUTCString()}, you wrote:\n> ${message.message.replace(/\n/g, "\n> ")}`,
    html: renderEmail({
      heading: `Hi ${message.name.split(" ")[0]},`,
      intro: body,
      quote: message.message,
      meta: [["You wrote", message.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })]],
    }),
  });
  if (!sent) throw new Error("The email could not be sent — check the Email Service setup in Integrations");
  const [reply] = await db.insert(schema.inboxReplies).values({ inboxId: id, body, sentBy }).returning();
  if (message.status === "unread") await setInboxStatus([id], "read");
  return reply;
};

const csvCell = (v: unknown) => {
  const raw = v instanceof Date ? v.toISOString() : String(v ?? "");
  // A leading = + - @ (or tab/CR) makes spreadsheets run the cell as a formula.
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const inboxCsv = async () => {
  const rows = await getDb().select().from(schema.inboxMessages).orderBy(desc(schema.inboxMessages.createdAt));
  const header = ["id", "created_at", "status", "name", "email", "subject", "message"];
  return [header.join(","), ...rows.map((r) => [r.id, r.createdAt, r.status, r.name, r.email, r.subject, r.message].map(csvCell).join(","))].join("\n");
};
