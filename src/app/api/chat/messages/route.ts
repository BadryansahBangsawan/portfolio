import { NextResponse } from "next/server";
import { z } from "zod";

import { getSessionUser } from "@/server/auth/session";
import { createMessage, listMessages } from "@/server/chat";
import { rateLimit } from "@/server/security";

import { chatErrorResponse } from "../respond";

export const dynamic = "force-dynamic";

export const GET = async () => {
  const user = await getSessionUser();
  const data = await listMessages(user?.email);
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
};

const Input = z.object({
  message: z.string().trim().min(1).max(1000),
  replyToId: z.string().uuid().nullish(),
});

export const POST = async (request: Request) => {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!(await rateLimit("CHAT_LIMITER", `chat:${user.id}`))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const parsed = Input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    const message = await createMessage(user, parsed.data.message, parsed.data.replyToId);
    return NextResponse.json({ message });
  } catch (error) {
    return chatErrorResponse(error);
  }
};
