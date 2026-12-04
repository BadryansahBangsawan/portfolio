import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getDb, schema } from "@/server/db";

const Input = z.object({
  logId: z.number().int().positive(),
  sessionId: z.string().min(8).max(64),
  value: z.union([z.literal(1), z.literal(-1), z.literal(0)]),
});

/** Thumbs up/down on an answer; scoped to the session that asked it. */
export const POST = async (request: Request) => {
  const parsed = Input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { logId, sessionId, value } = parsed.data;
  await getDb()
    .update(schema.smartTalkLogs)
    .set({ feedback: value || null })
    .where(and(eq(schema.smartTalkLogs.id, logId), eq(schema.smartTalkLogs.sessionId, sessionId)));
  return NextResponse.json({ ok: true });
};
