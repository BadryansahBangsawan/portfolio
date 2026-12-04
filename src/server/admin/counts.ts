import "server-only";

import { count, eq } from "drizzle-orm";

import { getDb, schema } from "@/server/db";

/** Badges in the admin sidebar and the notification bell. */
export const getAdminCounts = async () => {
  const db = getDb();
  const [[projects], [unread], [flagged]] = await Promise.all([
    db.select({ n: count() }).from(schema.projects),
    db.select({ n: count() }).from(schema.inboxMessages).where(eq(schema.inboxMessages.status, "unread")),
    db.select({ n: count() }).from(schema.chatMessages).where(eq(schema.chatMessages.status, "flagged")),
  ]);
  return { projects: projects.n, inbox: unread.n, chat: flagged.n };
};

export type AdminCounts = Awaited<ReturnType<typeof getAdminCounts>>;
