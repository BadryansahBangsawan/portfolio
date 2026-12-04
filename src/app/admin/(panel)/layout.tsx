import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminCounts } from "@/server/admin/counts";
import { ownerEmails, requireAdminPage } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireAdminPage();
  const counts = await getAdminCounts();
  return (
    <AdminShell
      counts={counts}
      user={{
        name: user.name,
        email: user.email,
        image: user.image,
        role: ownerEmails().includes(user.email) ? "Owner" : "Admin",
      }}
    >
      {children}
    </AdminShell>
  );
}
