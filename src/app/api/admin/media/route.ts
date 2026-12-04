import { NextResponse } from "next/server";

import { logActivity } from "@/server/activity";
import { MEDIA_FOLDERS, MediaError, uploadMedia, type MediaFolder } from "@/server/admin/media";
import { requireAdminApi } from "@/server/auth/session";

/** Multipart upload: one or more `file` fields + `folder` (+ optional `alt`). */
export const POST = async (request: Request) => {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;
  const form = await request.formData();
  const folder = String(form.get("folder") ?? "other") as MediaFolder;
  if (!MEDIA_FOLDERS.includes(folder)) return NextResponse.json({ error: "Invalid folder" }, { status: 400 });
  const files = form.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return NextResponse.json({ error: "No file" }, { status: 400 });

  try {
    const items = [];
    for (const file of files) items.push(await uploadMedia(file, folder, guard.user.email, form.get("alt") as string | null));
    await logActivity(guard.user.name, `Uploaded ${items.length === 1 ? items[0].filename : `${items.length} files`} to Media`, `/${folder}`);
    return NextResponse.json({ items });
  } catch (error) {
    const message = error instanceof MediaError ? error.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: error instanceof MediaError ? 400 : 500 });
  }
};
