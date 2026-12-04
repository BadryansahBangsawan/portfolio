import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { cache } from "react";

import { mediaUrl } from "@/lib/media";
import { getDb, schema } from "@/server/db";

export type ProjectCard = {
  slug: string;
  title: string;
  description: string;
  category: string;
  type: string | null;
  stacks: string[];
  cover: string | null;
  linkDemo: string | null;
  linkGithub: string | null;
  isFeatured: boolean;
};

export type ProjectDetail = ProjectCard & {
  content: string | null;
  gallery: string[];
  createdAt: Date;
  updatedAt: Date;
};

const published = and(
  eq(schema.projects.isVisible, true),
  eq(schema.projects.isDraft, false),
);

const toCard = (p: typeof schema.projects.$inferSelect): ProjectCard => ({
  slug: p.slug,
  title: p.title,
  description: p.description,
  category: p.category,
  type: p.type,
  stacks: p.stacks,
  cover: mediaUrl(p.coverKey),
  linkDemo: p.linkDemo,
  linkGithub: p.linkGithub,
  isFeatured: p.isFeatured,
});

/** Published projects: featured pinned first, then the admin sort order. */
export const getPublishedProjects = cache(async (): Promise<ProjectCard[]> => {
  const rows = await getDb()
    .select()
    .from(schema.projects)
    .where(published)
    .orderBy(desc(schema.projects.isFeatured), asc(schema.projects.sortOrder), asc(schema.projects.id));
  return rows.map(toCard);
});

/** Published project by slug; admins (includeHidden) can preview hidden/draft ones. */
export const getProjectBySlug = cache(async (slug: string, includeHidden = false) => {
  const row = await getDb().query.projects.findFirst({
    where: and(includeHidden ? undefined : published, eq(schema.projects.slug, slug)),
  });
  if (!row) return null;
  return {
    ...toCard(row),
    content: row.content,
    gallery: row.gallery.map((k) => mediaUrl(k)!),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  } satisfies ProjectDetail;
});

/** Category chips with counts, in first-seen order ("All" is added by the UI). */
export const categoryCounts = (projects: ProjectCard[]) => {
  const counts = new Map<string, number>();
  for (const p of projects) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count }));
};
