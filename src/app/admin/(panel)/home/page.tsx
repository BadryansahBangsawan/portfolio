import type { Metadata } from "next";

import { HomeProfileEditor } from "@/features/admin/home/HomeProfileEditor";
import { requireAdminPage } from "@/server/auth/session";
import { getSetting } from "@/server/settings";

export const metadata: Metadata = { title: "Home & Profile" };

export default async function AdminHomePage() {
  await requireAdminPage();
  const [profile, home] = await Promise.all([getSetting("profile"), getSetting("home")]);
  return <HomeProfileEditor initialProfile={profile} initialHome={home} />;
}
