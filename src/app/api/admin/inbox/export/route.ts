import { inboxCsv } from "@/server/admin/inbox";
import { requireAdminApi } from "@/server/auth/session";

/** Download every contact message as CSV. */
export const GET = async () => {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;
  return new Response(await inboxCsv(), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="inbox-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
};
