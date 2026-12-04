import type { Metadata } from "next";

import { Integrations } from "@/features/admin/integrations/Integrations";
import { integrationStatuses } from "@/server/admin/integrations";
import { requireAdminPage } from "@/server/auth/session";

export const metadata: Metadata = { title: "Integrations" };

export default async function AdminIntegrationsPage({ searchParams }: PageProps<"/admin/integrations">) {
  await requireAdminPage();
  const { spotify } = await searchParams;
  return <Integrations initial={await integrationStatuses()} flash={typeof spotify === "string" ? spotify : null} />;
}
