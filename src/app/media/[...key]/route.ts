import { getCloudflareContext } from "@opennextjs/cloudflare";

/** Serves files from the R2 media bucket at /media/<key>. */
export const GET = async (
  request: Request,
  { params }: RouteContext<"/media/[...key]">,
) => {
  const { key } = await params;
  const objectKey = key.map(decodeURIComponent).join("/");
  if (!objectKey || objectKey.includes("..")) {
    return new Response("Not found", { status: 404 });
  }

  const { env } = getCloudflareContext();
  const object = await env.MEDIA.get(objectKey, {
    onlyIf: request.headers,
    range: request.headers,
  });
  if (!object) return new Response("Not found", { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  // Keys can be replaced from the admin, so revalidate daily rather than forever.
  headers.set("cache-control", "public, max-age=86400, stale-while-revalidate=604800");
  headers.set("x-content-type-options", "nosniff");
  // Uploaded SVGs are same-origin documents: never let them run script.
  if (object.httpMetadata?.contentType?.includes("svg")) {
    headers.set("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  }

  if (!("body" in object) || !object.body) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(object.body, { headers });
};
