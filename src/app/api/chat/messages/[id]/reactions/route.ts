import { NextResponse } from "next/server";
import { z } from "zod";

import { REACTIONS } from "@/lib/chat";
import { getSessionUser } from "@/server/auth/session";
import { toggleReaction } from "@/server/chat";
import { rateLimit } from "@/server/security";

import { chatErrorResponse } from "../../../respond";

const Input = z.object({ emoji: z.enum(REACTIONS) });

export const POST = async (request: Request, { params }: RouteContext<"/api/chat/messages/[id]/reactions">) => {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // Every toggle is broadcast to the whole room.
  if (!(await rateLimit("ACTION_LIMITER", `react:${user.id}`))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const parsed = Input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { id } = await params;
  try {
    return NextResponse.json(await toggleReaction(user, id, parsed.data.emoji));
  } catch (error) {
    return chatErrorResponse(error);
  }
};
