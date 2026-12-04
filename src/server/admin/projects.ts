import "server-only";

import { and, asc, desc, eq, inArray, like, max, ne, or } from "drizzle-orm";
import { z } from "zod";

import { mediaUrl } from "@/lib/media";
import { getDb, schema } from "@/server/db";

import { deleteMedia } from "./media";

const keyOrNull = z
  .string()
  .trim()
  .max(300)
  .transform((v) => v.replace(/^\/media\//, "") || null)
  .nullable();

const urlOrNull = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !v || /^https?:\/\//.test(v), "Must start with http(s)://")
  .transform((v) => v || null)
  .nullable();

/** Everything an editor (admin form or MCP tool) may set on a project. */
export const ProjectInput = z.object({
  title: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes")
    .max(80),
  // Cards clamp it to two lines; the editor recommends ≤160 characters.
  description: z.string().trim().min(10).max(1000),
  category: z.string().trim().min(2).max(40).default("Other"),
  type: z.string().trim().max(80).nullable().default(null),
  stacks: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  linkDemo: urlOrNull.default(null),
  linkGithub: urlOrNull.default(null),
  content: z.string().max(50_000).nullable().default(null),
  coverKey: keyOrNull.default(null),
  gallery: z.array(z.string().trim().max(300)).max(20).default([]),
  isVisible: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isDraft: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
});
export type ProjectInput = z.input<typeof ProjectInput>;

export class ProjectError extends Error {}

export const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

const withUrls = (p: typeof schema.projects.$inferSelect) => ({ ...p, cover: mediaUrl(p.coverKey) });
export type AdminProject = ReturnType<typeof withUrls>;

export type ProjectFilter = "all" | "visible" | "hidden" | "featured" | "drafts";

export const listProjectsAdmin = async ({
  filter = "all",
  query,
  category,
  sort = "order",
}: { filter?: ProjectFilter; query?: string; category?: string; sort?: "order" | "updated" | "title" } = {}) => {
  const p = schema.projects;
  const where = and(
    filter === "visible" ? and(eq(p.isVisible, true), eq(p.isDraft, false)) : undefined,
    filter === "hidden" ? eq(p.isVisible, false) : undefined,
    filter === "featured" ? eq(p.isFeatured, true) : undefined,
    filter === "drafts" ? eq(p.isDraft, true) : undefined,
    category ? eq(p.category, category) : undefined,
    query ? or(like(p.title, `%${query}%`), like(p.slug, `%${query}%`)) : undefined,
  );
  const order = sort === "updated" ? [desc(p.updatedAt)] : sort === "title" ? [asc(p.title)] : [asc(p.sortOrder), asc(p.id)];
  return (await getDb().select().from(p).where(where).orderBy(...order)).map(withUrls);
};

export const projectCounts = async () => {
  const rows = await getDb()
    .select({ visible: schema.projects.isVisible, featured: schema.projects.isFeatured, draft: schema.projects.isDraft, category: schema.projects.category })
    .from(schema.projects);
  return {
    all: rows.length,
    visible: rows.filter((r) => r.visible && !r.draft).length,
    hidden: rows.filter((r) => !r.visible).length,
    featured: rows.filter((r) => r.featured).length,
    drafts: rows.filter((r) => r.draft).length,
    categories: [...new Set(rows.map((r) => r.category))].sort(),
  };
};

export const getProjectAdmin = async (idOrSlug: number | string) => {
  const row = await getDb().query.projects.findFirst({
    where: typeof idOrSlug === "number" ? eq(schema.projects.id, idOrSlug) : eq(schema.projects.slug, idOrSlug),
  });
  return row ? withUrls(row) : null;
};

const ensureUniqueSlug = async (slug: string, exceptId?: number) => {
  const clash = await getDb().query.projects.findFirst({
    where: and(eq(schema.projects.slug, slug), exceptId ? ne(schema.projects.id, exceptId) : undefined),
    columns: { id: true },
  });
  if (clash) throw new ProjectError(`The slug “${slug}” is already used by another project`);
};

export const createProject = async (input: ProjectInput) => {
  const data = ProjectInput.parse(input);
  await ensureUniqueSlug(data.slug);
  const db = getDb();
  const [{ last }] = await db.select({ last: max(schema.projects.sortOrder) }).from(schema.projects);
  const [row] = await db
    .insert(schema.projects)
    .values({ ...data, sortOrder: data.sortOrder ?? (last ?? 0) + 1 })
    .returning();
  return withUrls(row);
};

export const updateProject = async (id: number, input: Partial<ProjectInput>) => {
  const current = await getProjectAdmin(id);
  if (!current) throw new ProjectError("Project not found");
  const data = ProjectInput.parse({ ...current, ...input });
  if (data.slug !== current.slug) await ensureUniqueSlug(data.slug, id);
  const [row] = await getDb()
    .update(schema.projects)
    .set({ ...data, sortOrder: data.sortOrder ?? current.sortOrder })
    .where(eq(schema.projects.id, id))
    .returning();
  return withUrls(row);
};

export const duplicateProject = async (id: number) => {
  const p = await getProjectAdmin(id);
  if (!p) throw new ProjectError("Project not found");
  let slug = `${p.slug}-copy`;
  for (let i = 2; await getProjectAdmin(slug); i++) slug = `${p.slug}-copy-${i}`;
  return createProject({ ...p, title: `${p.title} (copy)`, slug, isVisible: false, isFeatured: false, isDraft: true, sortOrder: undefined });
};

/** Deletes the project and its own images (unless another place uses them). */
export const deleteProject = async (id: number) => {
  const db = getDb();
  const p = await getProjectAdmin(id);
  if (!p) throw new ProjectError("Project not found");
  await db.delete(schema.projects).where(eq(schema.projects.id, id));
  const keys = [p.coverKey, ...p.gallery].filter(Boolean) as string[];
  if (keys.length) {
    const rows = await db.select({ id: schema.media.id }).from(schema.media).where(inArray(schema.media.key, keys));
    for (const r of rows) await deleteMedia(r.id).catch(() => undefined); // still used elsewhere → keep
  }
  return p;
};

/** Saves a new order (ids in display order) in one D1 batch. */
export const reorderProjects = async (ids: number[]) => {
  const db = getDb();
  const [first, ...rest] = ids.map((id, i) =>
    db.update(schema.projects).set({ sortOrder: i + 1 }).where(eq(schema.projects.id, id)),
  );
  if (first) await db.batch([first, ...rest]);
};

export type BulkAction = "show" | "hide" | "feature" | "unfeature" | "delete";

export const bulkProjects = async (ids: number[], action: BulkAction) => {
  if (!ids.length) return 0;
  if (action === "delete") {
    for (const id of ids) await deleteProject(id);
    return ids.length;
  }
  const set =
    action === "show" ? { isVisible: true, isDraft: false } : action === "hide" ? { isVisible: false } : { isFeatured: action === "feature" };
  await getDb().update(schema.projects).set(set).where(inArray(schema.projects.id, ids));
  return ids.length;
};
