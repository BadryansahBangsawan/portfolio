import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { getSetting } from "@/server/settings";

const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";
const NOW_PLAYING_ENDPOINT =
  "https://api.spotify.com/v1/me/player/currently-playing";

export type NowPlaying =
  | { isPlaying: false }
  | {
      isPlaying: true;
      title: string;
      artist: string;
      album: string;
      albumArt: string | null;
      url: string | null;
      /** spotify:track:… for the listen-along embed. */
      uri: string;
      progressMs: number;
      durationMs: number;
    };

type SpotifyResult =
  | { ok: true; data: NowPlaying }
  | { ok: false; status: number; message: string };

// Access tokens live ~1h; keep one per isolate so most requests skip the
// token exchange.
let cachedToken: { value: string; expiresAt: number } | null = null;

const getAccessToken = async (env: CloudflareEnv) => {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) {
    return cachedToken.value;
  }
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET } = env;
  // A token from the admin "Reconnect" flow wins over the deploy-time secret.
  const SPOTIFY_REFRESH_TOKEN = (await getSetting("spotify")).refreshToken ?? env.SPOTIFY_REFRESH_TOKEN;
  if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET || !SPOTIFY_REFRESH_TOKEN) {
    return null;
  }

  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: SPOTIFY_REFRESH_TOKEN,
    }),
  });
  if (!res.ok) throw new Error(`Spotify token exchange failed (${res.status})`);

  const json = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    value: json.access_token,
    expiresAt: Date.now() + json.expires_in * 1000,
  };
  return cachedToken.value;
};

type SpotifyTrack = {
  name: string;
  artists?: { name: string }[];
  album?: { name: string; images?: { url: string }[] };
  external_urls?: { spotify?: string };
  uri: string;
  duration_ms: number;
};

const fetchNowPlaying = async (): Promise<SpotifyResult> => {
  const { env } = getCloudflareContext();
  try {
    const token = await getAccessToken(env);
    if (!token) return { ok: false, status: 503, message: "Spotify is not configured" };

    const res = await fetch(NOW_PLAYING_ENDPOINT, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 204) return { ok: true, data: { isPlaying: false } };
    if (!res.ok) return { ok: false, status: res.status, message: "Spotify request failed" };

    const json = (await res.json()) as {
      is_playing: boolean;
      progress_ms: number | null;
      currently_playing_type: string;
      item: SpotifyTrack | null;
    };
    const item = json.item;
    if (!json.is_playing || !item || json.currently_playing_type !== "track") {
      return { ok: true, data: { isPlaying: false } };
    }

    return {
      ok: true,
      data: {
        isPlaying: true,
        title: item.name,
        artist: item.artists?.map((a) => a.name).join(", ") ?? "",
        album: item.album?.name ?? "",
        albumArt: item.album?.images?.[0]?.url ?? null,
        url: item.external_urls?.spotify ?? null,
        uri: item.uri,
        progressMs: json.progress_ms ?? 0,
        durationMs: item.duration_ms,
      },
    };
  } catch (error) {
    return {
      ok: false,
      status: 502,
      message: error instanceof Error ? error.message : "Spotify request failed",
    };
  }
};

// Every open page polls every few seconds; within an isolate, share one
// Spotify call per FRESH_MS so traffic doesn't eat into Spotify's rate limit.
// Only the resolved value is shared (never a pending promise across requests).
const FRESH_MS = 3_000;
let recent: { at: number; result: SpotifyResult } | null = null;

export const getNowPlaying = async (): Promise<SpotifyResult> => {
  if (recent && Date.now() - recent.at < FRESH_MS) return recent.result;
  const result = await fetchNowPlaying();
  recent = { at: Date.now(), result };
  return result;
};

/** Forget the cached access token (after reconnecting). */
export const resetSpotifyToken = () => {
  cachedToken = null;
  recent = null;
};
