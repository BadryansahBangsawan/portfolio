/** Hex HMAC-SHA256 of "github-sync", keyed by `github-sync:${secret}` for domain separation: the header value for the cron-triggered sync route. */
export const cronKey = async (secret: string) => {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(`github-sync:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("github-sync"));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
};
