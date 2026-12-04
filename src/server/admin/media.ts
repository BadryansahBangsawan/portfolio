import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, desc, eq, like, or } from "drizzle-orm";

import { mediaUrl } from "@/lib/media";
import { getDb, schema } from "@/server/db";
import { getSetting } from "@/server/settings";

export const MEDIA_FOLDERS = ["projects", "logos", "files", "other"] as const;
export type MediaFolder = (typeof MEDIA_FOLDERS)[number];

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif", "image/svg+xml"];
const FILE_TYPES = ["application/pdf"];
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_FILE = 15 * 1024 * 1024;

export class MediaError extends Error {}

/** Width/height from PNG, JPEG, GIF or WebP headers (null for other types). */
const dimensions = (bytes: Uint8Array): { width: number; height: number } | null => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return { width: view.getUint32(16), height: view.getUint32(20) };
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
  if (bytes[0] === 0x52 && bytes[8] === 0x57 && bytes[12] === 0x56) {
    const chunk = String.fromCharCode(...bytes.slice(12, 16));
    if (chunk === "VP8X") return { width: 1 + (view.getUint32(24, true) & 0xffffff), height: 1 + (view.getUint32(27, true) & 0xffffff) };
    if (chunk === "VP8 ") return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    if (chunk === "VP8L") {
      const b = view.getUint32(21, true);
      return { width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) };
    }
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i < bytes.length) {
      if (bytes[i] !== 0xff) break;
      const marker = bytes[i + 1];
      const length = view.getUint16(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: view.getUint16(i + 7), height: view.getUint16(i + 5) };
      }
      i += 2 + length;
    }
  }
  return null;
};

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "file";

const extension = (name: string, type: string) =>
  (/\.([a-z0-9]{2,5})$/i.exec(name)?.[1] ?? type.split("/")[1]?.replace("svg+xml", "svg") ?? "bin").toLowerCase();

export type MediaItem = typeof schema.media.$inferSelect & { url: string; usedIn: string[] };

/** Where each key is referenced, as human labels ("Projects → Mts Darussalam"). */
const usageIndex = async () => {
  const db = getDb();
  const [projects, careers, education, about, seo] = await Promise.all([
    db.select({ title: schema.projects.title, cover: schema.projects.coverKey, gallery: schema.projects.gallery, content: schema.projects.content }).from(schema.projects),
    db.select({ name: schema.careers.company, logo: schema.careers.logoKey }).from(schema.careers),
    db.select({ name: schema.education.school, logo: schema.education.logoKey }).from(schema.education),
    getSetting("about"),
    getSetting("seo"),
  ]);
  const index = new Map<string, string[]>();
  const add = (key: string | null | undefined, label: string) => {
    if (!key) return;
    const k = key.replace(/^\/media\//, "");
    index.set(k, [...(index.get(k) ?? []), label]);
  };
  for (const p of projects) {
    add(p.cover, `Projects → ${p.title}`);
    p.gallery.forEach((g) => add(g, `Projects → ${p.title} (gallery)`));
    for (const m of p.content?.matchAll(/\/media\/([^\s)"']+)/g) ?? []) add(decodeURIComponent(m[1]), `Projects → ${p.title} (content)`);
  }
  careers.forEach((c) => add(c.logo, `About → Career → ${c.name}`));
  education.forEach((e) => add(e.logo, `About → Education → ${e.name}`));
  add(about.resumeUrl?.startsWith("/media/") ? about.resumeUrl : null, "About → Resume");
  add(about.portfolioUrl?.startsWith("/media/") ? about.portfolioUrl : null, "About → Portfolio PDF");
  add(seo.ogImage, "Settings → Share image");
  return index;
};

export const listMedia = async ({ folder, query }: { folder?: MediaFolder; query?: string } = {}): Promise<MediaItem[]> => {
  const filters = [
    folder ? eq(schema.media.folder, folder) : undefined,
    query ? or(like(schema.media.filename, `%${query}%`), like(schema.media.alt, `%${query}%`)) : undefined,
  ].filter(Boolean);
  const [rows, usage] = await Promise.all([
    getDb().select().from(schema.media).where(filters.length ? and(...filters) : undefined).orderBy(desc(schema.media.createdAt)),
    usageIndex(),
  ]);
  return rows.map((r) => ({ ...r, url: mediaUrl(r.key)!, usedIn: usage.get(r.key) ?? [] }));
};

export const mediaFolderCounts = async () => {
  const rows = await getDb().select({ folder: schema.media.folder }).from(schema.media);
  const counts: Record<string, number> = { all: rows.length };
  for (const r of rows) counts[r.folder] = (counts[r.folder] ?? 0) + 1;
  return counts;
};

const validate = (file: File) => {
  const isImage = IMAGE_TYPES.includes(file.type);
  if (!isImage && !FILE_TYPES.includes(file.type)) throw new MediaError(`Unsupported file type: ${file.type || "unknown"}`);
  if (file.size > (isImage ? MAX_IMAGE : MAX_FILE)) {
    throw new MediaError(`File too large (max ${isImage ? "5" : "15"} MB)`);
  }
};

/** Uploads to R2 under folder/<slug>-<rand>.<ext> and records it in D1. */
export const uploadMedia = async (file: File, folder: MediaFolder, uploadedBy: string, alt?: string | null) => {
  validate(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const key = `${folder}/${slug(file.name)}-${crypto.randomUUID().slice(0, 6)}.${extension(file.name, file.type)}`;
  await getCloudflareContext().env.MEDIA.put(key, bytes, { httpMetadata: { contentType: file.type } });
  const size = dimensions(bytes);
  const [row] = await getDb()
    .insert(schema.media)
    .values({
      key,
      folder,
      filename: file.name.slice(0, 120),
      contentType: file.type,
      size: file.size,
      width: size?.width ?? null,
      height: size?.height ?? null,
      alt: alt || null,
      uploadedBy,
    })
    .returning();
  return { ...row, url: mediaUrl(key)! };
};

/** Overwrites the file at the same key (keeps every reference working). */
export const replaceMedia = async (id: number, file: File) => {
  validate(file);
  const db = getDb();
  const row = await db.query.media.findFirst({ where: eq(schema.media.id, id) });
  if (!row) throw new MediaError("File not found");
  const bytes = new Uint8Array(await file.arrayBuffer());
  await getCloudflareContext().env.MEDIA.put(row.key, bytes, { httpMetadata: { contentType: file.type } });
  const size = dimensions(bytes);
  const [updated] = await db
    .update(schema.media)
    .set({ contentType: file.type, size: file.size, width: size?.width ?? null, height: size?.height ?? null, filename: file.name.slice(0, 120) })
    .where(eq(schema.media.id, id))
    .returning();
  return updated;
};

export const updateMediaAlt = async (id: number, alt: string) => {
  const [row] = await getDb().update(schema.media).set({ alt: alt.slice(0, 300) || null }).where(eq(schema.media.id, id)).returning();
  if (!row) throw new MediaError("File not found");
  return row;
};

/** Deletes from R2 and D1. Refuses while the file is referenced unless forced. */
export const deleteMedia = async (id: number, force = false) => {
  const db = getDb();
  const row = await db.query.media.findFirst({ where: eq(schema.media.id, id) });
  if (!row) throw new MediaError("File not found");
  const used = (await usageIndex()).get(row.key) ?? [];
  if (used.length && !force) throw new MediaError(`Still used in: ${used.join(", ")}`);
  await getCloudflareContext().env.MEDIA.delete(row.key);
  await db.delete(schema.media).where(eq(schema.media.id, id));
  return row;
};
