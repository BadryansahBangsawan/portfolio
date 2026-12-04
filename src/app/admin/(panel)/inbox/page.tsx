import type { Metadata } from "next";

import { Inbox } from "@/features/admin/inbox/Inbox";
import { inboxCounts, listInbox, type InboxFilter } from "@/server/admin/inbox";
import { requireAdminPage } from "@/server/auth/session";
import { getSetting } from "@/server/settings";

export const metadata: Metadata = { title: "Inbox" };

export default async function AdminInboxPage({ searchParams }: PageProps<"/admin/inbox">) {
  await requireAdminPage();
  const sp = await searchParams;
  const filter = (["unread", "all", "archived"] as const).find((f) => f === sp.filter) ?? "unread";
  const query = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const initialId = typeof sp.id === "string" && /^\d+$/.test(sp.id) ? Number(sp.id) : null;
  // An email link (?id=) to a message that isn't unread should still open it.
  const effectiveFilter: InboxFilter = initialId && filter === "unread" ? "all" : filter;
  const [messages, counts, profile] = await Promise.all([listInbox({ filter: effectiveFilter, query: query || undefined }), inboxCounts(), getSetting("profile")]);
  return <Inbox key={`${effectiveFilter}-${query}`} messages={messages} counts={counts} filter={effectiveFilter} query={query} initialId={initialId} owner={profile.email} />;
}
