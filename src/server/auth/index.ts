import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import { authSecret } from "@/lib/env";
import { getDb, schema } from "@/server/db";

const buildAuth = (env: CloudflareEnv) =>
  betterAuth({
    baseURL: env.BETTER_AUTH_URL || env.SITE_URL,
    secret: authSecret(env),
    database: drizzleAdapter(getDb(), { provider: "sqlite", schema }),
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        prompt: "select_account",
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      // Cache the session in a signed cookie for 5 minutes to skip a D1
      // read on most requests; blocking a user deletes their sessions.
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    advanced: { cookiePrefix: "bb" },
    // Names and avatars come from Google only: nothing in the app edits the
    // profile, and these routes would let anyone set an arbitrary image URL.
    disabledPaths: ["/update-user", "/change-email", "/delete-user"],
    plugins: [nextCookies()],
  });

export type Auth = ReturnType<typeof buildAuth>;

/**
 * better-auth bound to this request's D1 binding. The D1 binding only exists
 * inside a request on Workers, so the instance is created per request.
 */
export const getAuth = (): Auth => buildAuth(getCloudflareContext().env);
