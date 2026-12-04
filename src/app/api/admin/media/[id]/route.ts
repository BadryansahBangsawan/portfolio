import { NextResponse } from "next/server";

import { logActivity } from "@/server/activity";
import { MediaError, replaceMedia } from "@/server/admin/media";
import { requireAdminApi } from "@/server/auth/session";

/** Replace the file behind an existing key (multipart `file`). */
export const POST = async (request: Request, { params }: RouteContext<"/api/admin/media/[id]">) => {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;
  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  try {
    const item = await replaceMedia(Number((await params).id), file);
    await logActivity(guard.user.name, "Replaced media file", item.key);
    return NextResponse.json({ item });
  } catch (error) {
    return NextResponse.json({ error: error instanceof MediaError ? error.message : "Replace failed" }, { status: 400 });
  }
};
