import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

/** Best-effort client IP behind Cloudflare. */
export const clientIp = (request: Request) =>
  request.headers.get("cf-connecting-ip") ??
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
  "unknown";

/**
 * Workers rate limiting binding. Returns true when the call is allowed. If
 * the binding is missing (e.g. a tool without bindings) it fails open.
 */
export const rateLimit = async (
  limiter: "CONTACT_LIMITER" | "AI_LIMITER" | "CHAT_LIMITER" | "ACTION_LIMITER",
  key: string,
) => {
  const binding = getCloudflareContext().env[limiter] as RateLimit | undefined;
  if (!binding) return true;
  const { success } = await binding.limit({ key });
  return success;
};

/** Verifies a Turnstile token with Cloudflare's siteverify endpoint. */
export const verifyTurnstile = async (token: string | undefined, ip: string) => {
  const secret = getCloudflareContext().env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token) return false;
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
  });
  const data = (await res.json()) as { success: boolean };
  return data.success;
};
