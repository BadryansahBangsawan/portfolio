import { NextResponse } from "next/server";

import { getNowCoding } from "@/server/integrations/github-activity";

export const dynamic = "force-dynamic";

export const GET = async () =>
  NextResponse.json(await getNowCoding(), {
    // The result is already cached server-side for five minutes.
    headers: { "Cache-Control": "no-store" },
  });
