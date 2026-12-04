"use server";

import { revalidatePath } from "next/cache";

import { adminAction } from "@/server/admin/guard";
import { playground, saveSmartTalk } from "@/server/admin/smart-talk";
import type { Settings } from "@/server/settings";

export const publishSmartTalk = async (settings: Settings<"smartTalk">) =>
  adminAction(
    () => ({ action: "Published Smart Talk changes" }),
    async () => {
      await saveSmartTalk(settings);
      revalidatePath("/admin/smart-talk");
      revalidatePath("/[locale]/smart-talk", "page");
    },
  );

export const playgroundAction = async (question: string, draft: Settings<"smartTalk">) =>
  adminAction(null, () => playground(question.slice(0, 1000), draft));
