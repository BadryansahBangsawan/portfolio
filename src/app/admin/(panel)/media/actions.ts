"use server";

import { revalidatePath } from "next/cache";

import { adminAction } from "@/server/admin/guard";
import { deleteMedia, updateMediaAlt } from "@/server/admin/media";

export const saveAltText = async (id: number, alt: string) =>
  adminAction(null, async () => {
    await updateMediaAlt(id, alt);
    revalidatePath("/admin/media");
  });

export const removeMedia = async (id: number, force = false) =>
  adminAction(
    () => ({ action: "Deleted media file", target: String(id) }),
    async () => {
      const row = await deleteMedia(id, force);
      revalidatePath("/admin/media");
      return row.filename;
    },
  );
