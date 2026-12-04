import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { cache } from "react";

import { safeAvatar, safeName } from "@/lib/chat";
import { getSetting } from "@/server/settings";

import { getAuth } from "./index";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  isAdmin: boolean;
};

/** Owners from ADMIN_EMAILS (cannot be removed from the UI). */
export const ownerEmails = () =>
  (getCloudflareContext().env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/** Owners plus accounts invited in Admin → Settings → Admin access. */
export const isAdminEmail = async (email?: string | null) => {
  if (!email) return false;
  const lower = email.toLowerCase();
  if (ownerEmails().includes(lower)) return true;
  const { admins } = await getSetting("access");
  return admins.map((e) => e.toLowerCase()).includes(lower);
};

/** The signed-in user for this request, or null (deduplicated per request). */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, name, email, image, emailVerified } = session.user;
  return {
    id,
    name: safeName(name),
    email: email.toLowerCase(),
    image: safeAvatar(image),
    // An admin address only counts once Google has verified it.
    isAdmin: emailVerified && (await isAdminEmail(email)),
  };
});

/** For admin pages/layouts: redirects away unless the user is an admin. */
export const requireAdminPage = async (): Promise<SessionUser> => {
  const user = await getSessionUser();
  if (!user) redirect("/admin/sign-in");
  if (!user.isAdmin) redirect("/admin/sign-in?error=forbidden");
  return user;
};

type AdminGuard =
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse };

/** For admin API routes: returns the admin user or a 401/403 response. */
export const requireAdminApi = async (): Promise<AdminGuard> => {
  const user = await getSessionUser();
  if (!user)
    return {
      ok: false,
      response: NextResponse.json({ message: "Unauthorized" }, { status: 401 }),
    };
  if (!user.isAdmin)
    return {
      ok: false,
      response: NextResponse.json({ message: "Forbidden" }, { status: 403 }),
    };
  return { ok: true, user };
};
