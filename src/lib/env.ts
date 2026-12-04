/**
 * Production reuses the secrets the previous deployment already set, so a
 * few values fall back to their old names. Pure functions: also used by the
 * ChatRoom Durable Object.
 */
type Env = Pick<CloudflareEnv, "BETTER_AUTH_SECRET" | "NEXTAUTH_SECRET" | "GITHUB_TOKEN" | "GITHUB_READ_USER_TOKEN_PERSONAL">;

/** better-auth signing secret (also signs chat WebSocket tickets). */
export const authSecret = (env: Env) => env.BETTER_AUTH_SECRET || env.NEXTAUTH_SECRET || "";

/** Read-only GitHub token for the contributions calendar. */
export const githubToken = (env: Env) => env.GITHUB_TOKEN || env.GITHUB_READ_USER_TOKEN_PERSONAL || "";
