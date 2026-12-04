import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";

import { authSecret } from "@/lib/env";
import { getSessionUser } from "@/server/auth/session";
import { clientIp, rateLimit } from "@/server/security";

import { signTicket } from "../../../../../worker/ticket";

export const dynamic = "force-dynamic";

/**
 * Signed, two-minute ticket for the chat WebSocket. Signed-out viewers get an
 * anonymous one so they still count as "online" and receive live messages.
 */
export const GET = async (request: Request) => {
  if (!(await rateLimit("ACTION_LIMITER", `ticket:${clientIp(request)}`))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const user = await getSessionUser();
  const anon = new URL(request.url).searchParams.get("anon");
  const ticket = await signTicket(
    user
      ? { k: user.id, n: user.name, i: user.image }
      : { k: `anon:${anon && /^[a-z0-9-]{8,40}$/.test(anon) ? anon : crypto.randomUUID()}`, n: null, i: null },
    authSecret(getCloudflareContext().env),
  );
  return NextResponse.json({ ticket, available: !!getCloudflareContext().env.CHAT_ROOM }, { headers: { "Cache-Control": "no-store" } });
};
