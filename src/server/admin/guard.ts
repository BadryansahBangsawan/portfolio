import "server-only";

import { logActivity } from "@/server/activity";
import { getSessionUser, type SessionUser } from "@/server/auth/session";

class AdminError extends Error {}

/** Throws unless the caller is a signed-in admin; use at the top of every admin server action. */
const requireAdmin = async (): Promise<SessionUser> => {
  const user = await getSessionUser();
  if (!user?.isAdmin) throw new AdminError("Forbidden");
  return user;
};

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

/**
 * Wraps an admin server action: checks the session, runs it, records an
 * activity line and turns thrown errors into a serialisable result.
 */
export const adminAction = async <T,>(
  activity: ((user: SessionUser) => { action: string; target?: string | null }) | null,
  run: (user: SessionUser) => Promise<T>,
): Promise<ActionResult<T>> => {
  try {
    const user = await requireAdmin();
    const data = await run(user);
    if (activity) {
      const { action, target } = activity(user);
      await logActivity(user.name, action, target);
    }
    return { ok: true, data };
  } catch (error) {
    console.error("[admin]", error);
    return { ok: false, error: error instanceof Error ? error.message : "Something went wrong" };
  }
};
