"use server";

import { revalidatePath } from "next/cache";

import { adminAction } from "@/server/admin/guard";
import { saveAdmins, saveSeo, saveSiteOptions, saveSocialLinks, type SocialLinkInput } from "@/server/admin/settings";
import type { Settings } from "@/server/settings";

export const saveSettings = async (input: {
  social: SocialLinkInput[];
  seo: Settings<"seo">;
  admins: string[];
  site: Pick<Settings<"site">, "maintenance" | "defaultLocale">;
}) =>
  adminAction(
    () => ({ action: "Updated settings" }),
    async () => {
      await saveSocialLinks(input.social);
      await Promise.all([saveSeo(input.seo), saveAdmins(input.admins), saveSiteOptions(input.site)]);
      revalidatePath("/", "layout");
    },
  );

