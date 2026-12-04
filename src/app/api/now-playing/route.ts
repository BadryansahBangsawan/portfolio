import { NextResponse } from "next/server";

import { getNowPlaying } from "@/server/integrations/spotify";

export const dynamic = "force-dynamic";

export const GET = async () => {
  const result = await getNowPlaying();
  // A Spotify outage must never break the page chrome: report "not playing".
  const data = result.ok ? result.data : { isPlaying: false as const };
  return NextResponse.json(data, {
    // Clients poll every few seconds; any HTTP caching would only add delay.
    headers: { "Cache-Control": "no-store" },
  });
};
