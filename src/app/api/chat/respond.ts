import { NextResponse } from "next/server";

import { ChatError } from "@/server/chat";

const STATUS: Record<ChatError["code"], number> = {
  closed: 423,
  blocked: 403,
  rate_limited: 429,
  not_found: 404,
  forbidden: 403,
};

/** Maps ChatError to a JSON error response; rethrows anything else. */
export const chatErrorResponse = (error: unknown) => {
  if (error instanceof ChatError) {
    return NextResponse.json({ error: error.code }, { status: STATUS[error.code] });
  }
  throw error;
};
