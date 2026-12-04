import { NextResponse } from "next/server";

import { getSessionUser } from "@/server/auth/session";
import { deleteMessage } from "@/server/chat";

import { chatErrorResponse } from "../../respond";

export const DELETE = async (_request: Request, { params }: RouteContext<"/api/chat/messages/[id]">) => {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    await deleteMessage(user, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return chatErrorResponse(error);
  }
};
