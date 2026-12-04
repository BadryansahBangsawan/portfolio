import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";

import { McpAdmin } from "@/features/admin/mcp/McpAdmin";
import { requireAdminPage } from "@/server/auth/session";
import { listTokens, mcpStats } from "@/server/mcp/tokens";
import { getSetting } from "@/server/settings";

export const metadata: Metadata = { title: "MCP Server" };

export default async function AdminMcpPage() {
  await requireAdminPage();
  const [tokens, stats, { enabled }] = await Promise.all([listTokens(), mcpStats(), getSetting("mcp")]);
  return (
    <McpAdmin
      url={`${getCloudflareContext().env.SITE_URL}/api/mcp`}
      enabled={enabled}
      stats={stats}
      tokens={tokens}
    />
  );
}
