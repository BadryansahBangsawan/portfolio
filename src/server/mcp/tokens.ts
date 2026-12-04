import "server-only";

import { and, count, desc, eq, gte, isNull, or, gt } from "drizzle-orm";
import { z } from "zod";

import { MCP_PAGES, type McpPermissions } from "@/lib/mcp";
import { getDb, schema } from "@/server/db";

const DAY = 86_400_000;
const TOKEN_PREFIX = "bbp_live_";

const level = z.object({ read: z.boolean(), write: z.boolean(), delete: z.boolean() });
const Permissions = z.object(Object.fromEntries(MCP_PAGES.map((p) => [p.id, level])) as Record<(typeof MCP_PAGES)[number]["id"], typeof level>);

export const NewTokenInput = z.object({
  name: z.string().trim().min(2).max(60),
  /** null = never expires. */
  expiresInDays: z.union([z.literal(7), z.literal(30), z.literal(90), z.literal(365)]).nullable(),
  permissions: Permissions,
});
export type NewTokenInput = z.input<typeof NewTokenInput>;

const hashToken = async (token: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

/**
 * Creates a token and returns its full value once; only the SHA-256 hash,
 * prefix and last four characters are stored.
 */
export const createToken = async (input: NewTokenInput, createdBy: string) => {
  const data = NewTokenInput.parse(input);
  // Reading needs no write; writing needs reading the thing first.
  for (const p of MCP_PAGES) {
    const perm = data.permissions[p.id];
    if (perm.write || perm.delete) perm.read = true;
  }
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  const token = TOKEN_PREFIX + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const [row] = await getDb()
    .insert(schema.mcpTokens)
    .values({
      name: data.name,
      tokenHash: await hashToken(token),
      tokenPrefix: token.slice(0, TOKEN_PREFIX.length + 4),
      tokenLast4: token.slice(-4),
      permissions: data.permissions as McpPermissions,
      createdBy,
      expiresAt: data.expiresInDays ? new Date(Date.now() + data.expiresInDays * DAY) : null,
    })
    .returning();
  return { token, row };
};

/** Every token for the admin table (without the hash). */
export const listTokens = async () =>
  getDb().query.mcpTokens.findMany({ columns: { tokenHash: false }, orderBy: desc(schema.mcpTokens.createdAt) });
export type McpTokenRow = typeof schema.mcpTokens.$inferSelect;

export const revokeToken = async (id: number) => {
  const [row] = await getDb()
    .update(schema.mcpTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(schema.mcpTokens.id, id), isNull(schema.mcpTokens.revokedAt)))
    .returning();
  if (!row) throw new Error("Token not found or already revoked");
  return row;
};

/** Live token for a bearer value, or null when unknown, revoked or expired. */
export const verifyToken = async (bearer: string | null | undefined) => {
  if (!bearer?.startsWith(TOKEN_PREFIX)) return null;
  const row = await getDb().query.mcpTokens.findFirst({ where: eq(schema.mcpTokens.tokenHash, await hashToken(bearer)) });
  if (!row || row.revokedAt || (row.expiresAt && row.expiresAt.getTime() < Date.now())) return null;
  return row;
};

/** Stamps "last used", at most once a minute per token. */
export const touchToken = async (row: McpTokenRow) => {
  if (row.lastUsedAt && Date.now() - row.lastUsedAt.getTime() < 60_000) return;
  await getDb().update(schema.mcpTokens).set({ lastUsedAt: new Date() }).where(eq(schema.mcpTokens.id, row.id));
};

export const logCall = async (call: { tokenId: number | null; tokenName: string; tool: string; target?: string | null; status: number; message?: string | null; durationMs?: number }) => {
  await getDb()
    .insert(schema.mcpCalls)
    .values({ ...call, target: call.target?.slice(0, 120) ?? null, message: call.message?.slice(0, 300) ?? null });
};

const activeWhere = () =>
  and(isNull(schema.mcpTokens.revokedAt), or(isNull(schema.mcpTokens.expiresAt), gt(schema.mcpTokens.expiresAt, new Date())));

export const activeTokenCount = async () => (await getDb().select({ n: count() }).from(schema.mcpTokens).where(activeWhere()))[0].n;

export const mcpStats = async () => {
  const db = getDb();
  const since = new Date(Date.now() - DAY);
  const c = schema.mcpCalls;
  const [[calls], [errors], active, recent] = await Promise.all([
    db.select({ n: count() }).from(c).where(gte(c.createdAt, since)),
    db.select({ n: count() }).from(c).where(and(gte(c.createdAt, since), gte(c.status, 400))),
    activeTokenCount(),
    db.select().from(c).orderBy(desc(c.createdAt)).limit(20),
  ]);
  return { calls: calls.n, errors: errors.n, active, recent };
};
