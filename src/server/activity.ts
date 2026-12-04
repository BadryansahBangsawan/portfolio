import "server-only";

import { getDb, schema } from "@/server/db";

/** Adds a line to the admin Overview "Recent activity" feed (never throws). */
export const logActivity = async (actor: string, action: string, target?: string | null) => {
  try {
    await getDb().insert(schema.activityLog).values({ actor, action, target: target ?? null });
  } catch (error) {
    console.error("[activity] log failed", error);
  }
};
