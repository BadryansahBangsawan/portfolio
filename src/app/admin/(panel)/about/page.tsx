import type { Metadata } from "next";

import { AboutAdmin } from "@/features/admin/about/AboutAdmin";
import { getAboutAdmin } from "@/server/admin/about";
import { requireAdminPage } from "@/server/auth/session";
import { getSetting } from "@/server/settings";

export const metadata: Metadata = { title: "About" };

export default async function AdminAboutPage() {
  await requireAdminPage();
  const [data, about] = await Promise.all([getAboutAdmin(), getSetting("about")]);
  return <AboutAdmin data={data} files={{ resumeUrl: about.resumeUrl, portfolioUrl: about.portfolioUrl }} />;
}
