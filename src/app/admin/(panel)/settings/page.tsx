import type { Metadata } from "next";

import { SettingsAdmin } from "@/features/admin/settings/SettingsAdmin";
import { requireAdminPage } from "@/server/auth/session";
import { getSettingsAdmin } from "@/server/admin/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const user = await requireAdminPage();
  const initial = await getSettingsAdmin();
  return <SettingsAdmin initial={initial} me={user.email} />;
}
