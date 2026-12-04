import type { Metadata } from "next";

import { SmartTalkAdmin } from "@/features/admin/smart-talk/SmartTalkAdmin";
import { knowledgeSummary, listSmartTalkLogs, smartTalkStats } from "@/server/admin/smart-talk";
import { requireAdminPage } from "@/server/auth/session";
import { getSetting } from "@/server/settings";

export const metadata: Metadata = { title: "Smart Talk" };

export default async function AdminSmartTalkPage() {
  await requireAdminPage();
  const [settings, stats, knowledge, logs] = await Promise.all([getSetting("smartTalk"), smartTalkStats(), knowledgeSummary(), listSmartTalkLogs()]);
  return <SmartTalkAdmin key={JSON.stringify(settings)} initial={settings} stats={stats} knowledge={knowledge} logs={logs} />;
}
