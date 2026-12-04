import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { logActivity } from "@/server/activity";
import { requireAdminApi } from "@/server/auth/session";
import { resetSpotifyToken } from "@/server/integrations/spotify";
import { setSetting } from "@/server/settings";

/** Spotify OAuth callback: stores the new refresh token in D1. */
export const GET = async (request: Request) => {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;
  const url = new URL(request.url);
  const back = (status: string) => NextResponse.redirect(new URL(`/admin/integrations?spotify=${status}`, url.origin));
  const state = (await cookies()).get("spotify_oauth_state")?.value;
  const code = url.searchParams.get("code");
  if (!code || !state || state !== url.searchParams.get("state")) return back("error");

  const { env } = getCloudflareContext();
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: `${url.origin}/api/admin/integrations/spotify/callback` }),
  });
  const data = (await res.json()) as { refresh_token?: string };
  if (!res.ok || !data.refresh_token) return back("error");

  await setSetting("spotify", { refreshToken: data.refresh_token, connectedAt: Date.now() });
  resetSpotifyToken();
  await logActivity(guard.user.name, "Reconnected Spotify");
  return back("connected");
};
