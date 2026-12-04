import { getCloudflareContext } from "@opennextjs/cloudflare";

import { GITHUB_USERNAME } from "@/server/integrations/github";
import { type PushedRepo, refreshNowCoding } from "@/server/integrations/github-activity";

export const dynamic = "force-dynamic";

type PushPayload = {
  ref?: string;
  deleted?: boolean;
  repository?: PushedRepo & { owner?: { login?: string }; pushed_at?: number | string };
};

const hexToBytes = (hex: string) => {
  if (!/^[0-9a-f]{64}$/.test(hex)) return null;
  return Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16));
};

/** Checks X-Hub-Signature-256 (HMAC-SHA256 of the raw body); `verify` compares in constant time. */
const validSignature = async (secret: string, body: ArrayBuffer, header: string | null) => {
  const signature = header?.startsWith("sha256=") ? hexToBytes(header.slice("sha256=".length)) : null;
  if (!signature) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("HMAC", key, signature, body);
};

/**
 * GitHub push webhook (a GitHub App installed on all of Badry's repos):
 * rebuilds the island's coding state and pushes it to every open tab.
 */
export const POST = async (request: Request) => {
  const { env, ctx } = getCloudflareContext();
  const secret = (env as { GITHUB_WEBHOOK_SECRET?: string }).GITHUB_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook not configured", { status: 503 });

  const body = await request.arrayBuffer();
  if (!(await validSignature(secret, body, request.headers.get("x-hub-signature-256")))) {
    return new Response("Invalid signature", { status: 401 });
  }

  const event = request.headers.get("x-github-event");
  if (event === "ping") return Response.json({ ok: true });
  if (event !== "push") return new Response(null, { status: 204 });

  const payload = JSON.parse(new TextDecoder().decode(body)) as PushPayload;
  const repo = payload.repository;
  // Only branch pushes to Badry's own repos; tag pushes and branch deletions don't count.
  if (!repo || payload.deleted || !payload.ref?.startsWith("refs/heads/") || repo.owner?.login !== GITHUB_USERNAME) {
    return new Response(null, { status: 204 });
  }
  const pushedAt =
    typeof repo.pushed_at === "number" ? new Date(repo.pushed_at * 1000).toISOString() : (repo.pushed_at ?? new Date().toISOString());
  const branch = payload.ref.slice("refs/heads/".length);

  // Answer GitHub right away; the commit lookup and broadcast finish in the background.
  ctx.waitUntil(
    (async () => {
      try {
        const data = await refreshNowCoding(repo, pushedAt, branch);
        const ns = env.STATUS_HUB as typeof env.STATUS_HUB | undefined;
        if (ns) await ns.get(ns.idFromName("global")).broadcast({ type: "coding", data });
      } catch (error) {
        console.error("[github-webhook] refresh failed", error instanceof Error ? error.message : error);
      }
    })(),
  );
  return new Response(null, { status: 202 });
};
