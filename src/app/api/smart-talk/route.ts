import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getDb, schema } from "@/server/db";
import { streamChat } from "@/server/integrations/ai";
import { clientIp, rateLimit } from "@/server/security";
import { getSetting } from "@/server/settings";
import { buildMessages } from "@/server/smart-talk";

const Input = z.object({
  sessionId: z.string().min(8).max(64),
  locale: z.enum(["en", "id"]).optional(),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(2000) }))
    .min(1)
    .max(30),
});

/** Streams a Smart Talk answer as text/plain; X-Log-Id identifies it for feedback. */
export const POST = async (request: Request) => {
  const ip = clientIp(request);
  if (!(await rateLimit("AI_LIMITER", `ai:${ip}`))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const parsed = Input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const settings = await getSetting("smartTalk");
  if (!settings.enabled) return NextResponse.json({ error: "disabled" }, { status: 503 });

  const { sessionId, locale, messages } = parsed.data;
  const question = messages.findLast((m) => m.role === "user")!.content;
  const db = getDb();
  const [log] = await db
    .insert(schema.smartTalkLogs)
    .values({ sessionId, locale, question, source: "smart-talk" })
    .returning({ id: schema.smartTalkLogs.id });

  const started = Date.now();
  try {
    const stream = await streamChat(
      await buildMessages(messages),
      { model: settings.model || undefined, temperature: settings.temperature, maxTokens: Math.round(settings.maxWords * 3) },
      // Awaited inside the stream's flush so the log is written before the
      // response completes (waitUntil from flush is not reliable everywhere).
      (answer) =>
        db
          .update(schema.smartTalkLogs)
          .set({ answer, latencyMs: Date.now() - started })
          .where(eq(schema.smartTalkLogs.id, log.id))
          .then(() => undefined),
    );
    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Log-Id": String(log.id),
      },
    });
  } catch (error) {
    console.error("[smart-talk]", error);
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
};
