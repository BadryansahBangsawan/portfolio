"use client";

import type { MediaFolder } from "@/server/admin/media";

export type UploadedMedia = { id: number; key: string; url: string; filename: string; contentType: string };

/** Uploads files to /api/admin/media; throws with the server's message. */
export const uploadFiles = async (files: File[] | FileList, folder: MediaFolder, alt?: string) => {
  const form = new FormData();
  for (const f of Array.from(files)) form.append("file", f);
  form.append("folder", folder);
  if (alt) form.append("alt", alt);
  const res = await fetch("/api/admin/media", { method: "POST", body: form });
  const data = (await res.json()) as { items?: UploadedMedia[]; error?: string };
  if (!res.ok || !data.items) throw new Error(data.error ?? "Upload failed");
  return data.items;
};

export const formatBytes = (n: number) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`;
