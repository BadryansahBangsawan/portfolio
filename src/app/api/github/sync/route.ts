import { getCloudflareContext } from "@opennextjs/cloudflare";
import { revalidatePath } from "next/cache";

import { authSecret } from "@/lib/env";
import { cronKey } from "@/lib/cron-key";
import { syncGithubProjects } from "@/server/github-import/sync";

export const dynamic = "force-dynamic";

/** Length check plus XOR over every byte, so the time does not depend on where the strings differ. */
const sameKey = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

/** Called by the hourly cron (worker `scheduled`) with the derived `x-cron-key`. */
export const POST = async (request: Request) => {
  const { env } = getCloudflareContext();
  const secret = authSecret(env);
  const given = request.headers.get("x-cron-key") ?? "";
  if (!secret || !sameKey(given, await cronKey(secret))) {
    return new Response("Unauthorized", { status: 401, headers: { "cache-control": "no-store" } });
  }
  const result = await syncGithubProjects();
  if (result.imported.length) revalidatePath("/admin", "layout");
  return Response.json(result, { headers: { "cache-control": "no-store" } });
};
