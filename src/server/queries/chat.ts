import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";
import { cache } from "react";

import { getDb, schema } from "@/server/db";

export type ChatTeaser = {
  people: { name: string; image: string | null }[];
  visitorCount: number;
  latest: { name: string; message: string; createdAt: Date } | null;
};

/** Small summary of the public chat for the Home "Chat Room" card. */
export const getChatTeaser = cache(async (): Promise<ChatTeaser> => {
  const db = getDb();
  const visible = and(eq(schema.chatMessages.status, "visible"), eq(schema.chatMessages.isBot, false));

  const [latest, people, [{ count }]] = await Promise.all([
    db.query.chatMessages.findFirst({
      where: and(visible, eq(schema.chatMessages.isAuthor, false)),
      orderBy: desc(schema.chatMessages.createdAt),
      columns: { name: true, message: true, createdAt: true },
    }),
    db
      .select({
        name: schema.chatMessages.name,
        image: sql<string | null>`max(${schema.chatMessages.image})`,
        last: sql<number>`max(${schema.chatMessages.createdAt})`,
      })
      .from(schema.chatMessages)
      .where(visible)
      .groupBy(schema.chatMessages.email)
      .orderBy(sql`3 desc`)
      .limit(4),
    db
      .select({ count: sql<number>`count(distinct ${schema.chatMessages.email})` })
      .from(schema.chatMessages)
      .where(visible),
  ]);

  return {
    people: people.map(({ name, image }) => ({ name, image })),
    visitorCount: Math.max(0, count - people.length),
    latest: latest ?? null,
  };
});
