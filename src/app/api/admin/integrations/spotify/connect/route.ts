import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";

import { requireAdminApi } from "@/server/auth/session";

const SCOPES = "user-read-currently-playing user-read-playback-state";

/** Starts Spotify OAuth (Admin → Integrations → Reconnect). */
export const GET = async (request: Request) => {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;
  const { env } = getCloudflareContext();
  const state = crypto.randomUUID();
  const redirectUri = `${new URL(request.url).origin}/api/admin/integrations/spotify/callback`;
  const url = new URL("https://accounts.spotify.com/authorize");
  url.search = new URLSearchParams({ client_id: env.SPOTIFY_CLIENT_ID, response_type: "code", redirect_uri: redirectUri, scope: SCOPES, state }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set("spotify_oauth_state", state, { httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", path: "/api/admin/integrations/spotify", maxAge: 600 });
  return res;
};
