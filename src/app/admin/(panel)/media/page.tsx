import type { Metadata } from "next";

import { MediaLibrary } from "@/features/admin/media/MediaLibrary";
import { listMedia, MEDIA_FOLDERS, mediaFolderCounts, type MediaFolder } from "@/server/admin/media";
import { requireAdminPage } from "@/server/auth/session";

export const metadata: Metadata = { title: "Media Library" };

export default async function MediaPage({ searchParams }: PageProps<"/admin/media">) {
  await requireAdminPage();
  const { folder: f, q } = await searchParams;
  const folder = MEDIA_FOLDERS.includes(f as MediaFolder) ? (f as MediaFolder) : undefined;
  const query = typeof q === "string" ? q.slice(0, 80) : "";
  const [items, counts, all] = await Promise.all([
    listMedia({ folder, query: query || undefined }),
    mediaFolderCounts(),
    listMedia(),
  ]);
  return (
    <MediaLibrary
      items={items}
      counts={counts}
      folder={folder ?? "all"}
      query={query}
      totalSize={all.reduce((n, m) => n + m.size, 0)}
    />
  );
}
