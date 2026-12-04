import "server-only";

const memory = new Map<string, { expires: number; value: unknown }>();

/**
 * Caches a JSON-serialisable result for `ttl` seconds in the Workers Cache API
 * (shared per colo), falling back to isolate memory where `caches` is absent
 * (next dev). Errors from `load` are not cached.
 */
export const cached = async <T>(
  key: string,
  ttl: number,
  load: () => Promise<T>,
): Promise<T> => {
  const hit = memory.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;

  const store =
    typeof caches !== "undefined" && "default" in caches
      ? (caches as unknown as { default: Cache }).default
      : null;
  const url = `https://cache.internal/${encodeURIComponent(key)}`;

  if (store) {
    const res = await store.match(url);
    if (res) {
      const value = (await res.json()) as T;
      memory.set(key, { expires: Date.now() + 10_000, value });
      return value;
    }
  }

  const value = await load();
  memory.set(key, { expires: Date.now() + ttl * 1000, value });
  if (store) {
    await store.put(
      url,
      new Response(JSON.stringify(value), {
        headers: { "content-type": "application/json", "cache-control": `max-age=${ttl}` },
      }),
    );
  }
  return value;
};

/** Replaces a cached value right away (e.g. after a webhook says it changed). */
export const setCached = async <T>(key: string, ttl: number, value: T) => {
  memory.set(key, { expires: Date.now() + ttl * 1000, value });
  const store =
    typeof caches !== "undefined" && "default" in caches
      ? (caches as unknown as { default: Cache }).default
      : null;
  if (!store) return;
  await store.put(
    `https://cache.internal/${encodeURIComponent(key)}`,
    new Response(JSON.stringify(value), {
      headers: { "content-type": "application/json", "cache-control": `max-age=${ttl}` },
    }),
  );
};
