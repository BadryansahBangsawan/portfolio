import type { Metadata } from "next";

import { ChatModeration } from "@/features/admin/chat/ChatModeration";
import { chatAdminCounts, listBlocks, listChatAdmin, type ChatFilter } from "@/server/admin/chat";
import { requireAdminPage } from "@/server/auth/session";
import { getSetting } from "@/server/settings";

export const metadata: Metadata = { title: "Chat Room" };

const FILTERS = ["all", "flagged", "pinned", "hidden", "blocked"] as const;

export default async function AdminChatPage({ searchParams }: PageProps<"/admin/chat">) {
  await requireAdminPage();
  const sp = await searchParams;
  const filter = (FILTERS.find((f) => f === sp.filter) ?? "all") as ChatFilter | "blocked";
  const query = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const [messages, counts, blocks, settings] = await Promise.all([
    filter === "blocked" ? Promise.resolve([]) : listChatAdmin({ filter, query: query || undefined }),
    chatAdminCounts(),
    listBlocks(),
    getSetting("chat"),
  ]);
  return <ChatModeration key={`${filter}-${query}`} messages={messages} counts={counts} blocks={blocks} filter={filter} query={query} settings={settings} />;
}
