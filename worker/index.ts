/**
 * Custom Worker entry: routes chat WebSockets to the ChatRoom Durable Object
 * and everything else to the OpenNext (Next.js) handler.
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- the file only exists after `opennextjs-cloudflare build`, so @ts-expect-error would fail before a build
// @ts-ignore
import handler from "../.open-next/worker.js";

import { cronKey } from "../src/lib/cron-key";
import { authSecret } from "../src/lib/env";

export { ChatRoom } from "./chat-room";
export { StatusHub } from "./status-hub";

const MEDIA_PREFIX = "/media/";

/**
 * OpenNext's image optimizer reads local images only through env.ASSETS,
 * but /media/* lives in R2. For /_next/image requests, hand it an ASSETS
 * that serves those keys straight from the bucket.
 */
const withMediaAssets = (env: CloudflareEnv): CloudflareEnv => {
  const assets = env.ASSETS;
  if (!assets) return env;
  return {
    ...env,
    ASSETS: {
      connect: assets.connect.bind(assets),
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        const { pathname } = new URL(input instanceof Request ? input.url : input.toString());
        if (!pathname.startsWith(MEDIA_PREFIX)) return assets.fetch(input, init);
        const key = pathname.slice(MEDIA_PREFIX.length).split("/").map(decodeURIComponent).join("/");
        const object = key && !key.includes("..") ? await env.MEDIA.get(key) : null;
        if (!object) return new Response("Not found", { status: 404 });
        const headers = new Headers();
        object.writeHttpMetadata(headers);
        return new Response(object.body, { headers });
      },
    },
  };
};

/**
 * Workers run in front of the CDN cache, so without this every
 * /_next/image hit is a fresh Images transform. Cache each width/quality/
 * format variant for a day in the colo's cache.
 */
const cachedImage = async (request: Request, env: CloudflareEnv, ctx: ExecutionContext): Promise<Response> => {
  if (request.method !== "GET") return handler.fetch(request, withMediaAssets(env), ctx);
  const accept = request.headers.get("Accept") ?? "";
  const format = accept.includes("image/avif") ? "avif" : accept.includes("image/webp") ? "webp" : "original";
  const key = new URL(request.url);
  key.searchParams.set("__format", format);
  // The DOM lib in tsconfig hides workerd's caches.default.
  const cache = (caches as unknown as { default: Cache }).default;
  const hit = await cache.match(key.toString());
  if (hit) return hit;
  const response: Response = await handler.fetch(request, withMediaAssets(env), ctx);
  if (!response.ok) return response;
  const cached = new Response(response.body, response);
  if (!cached.headers.has("Cache-Control")) cached.headers.set("Cache-Control", "public, max-age=86400");
  ctx.waitUntil(cache.put(key.toString(), cached.clone()));
  return cached;
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // One canonical host: the Google sign-in cookie is host-only, so a login
    // started on www. failed with state_mismatch at the apex callback.
    if (url.hostname.startsWith("www.")) {
      url.hostname = url.hostname.slice("www.".length);
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/api/chat/ws") {
      return env.CHAT_ROOM.get(env.CHAT_ROOM.idFromName("global")).fetch(request);
    }
    if (url.pathname === "/api/status/ws") {
      const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
      const { success } = env.ACTION_LIMITER ? await env.ACTION_LIMITER.limit({ key: `status-ws:${ip}` }) : { success: true };
      if (!success) return new Response("Too many connections", { status: 429 });
      return env.STATUS_HUB.get(env.STATUS_HUB.idFromName("global")).fetch(request);
    }
    if (url.pathname.startsWith("/_next/image")) return cachedImage(request, env, ctx);
    return handler.fetch(request, env, ctx);
  },

  /** Hourly cron: ask our own route to import new GitHub repos as draft projects. */
  async scheduled(_controller, env, ctx) {
    const key = await cronKey(authSecret(env));
    ctx.waitUntil(
      (async () => {
        const res: Response = await handler.fetch(
          new Request(`${env.SITE_URL}/api/github/sync`, { method: "POST", headers: { "x-cron-key": key } }),
          env,
          ctx,
        );
        if (!res.ok) console.error("[github-import] cron sync failed with status", res.status);
      })(),
    );
  },
} satisfies ExportedHandler<CloudflareEnv>;
