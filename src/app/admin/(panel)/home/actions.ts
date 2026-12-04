"use server";

import { revalidatePath } from "next/cache";

import { adminAction } from "@/server/admin/guard";
import { setSetting, type Settings } from "@/server/settings";

export const saveHomeProfile = async (profile: Settings<"profile">, home: Settings<"home">) =>
  adminAction(
    () => ({ action: "Updated Home & Profile" }),
    async () => {
      await Promise.all([setSetting("profile", profile), setSetting("home", home)]);
      revalidatePath("/", "layout");
    },
  );
