import type { Metadata } from "next";

import { ProjectsTable } from "@/features/admin/projects/ProjectsTable";
import { listProjectsAdmin, projectCounts, type ProjectFilter } from "@/server/admin/projects";
import { requireAdminPage } from "@/server/auth/session";

export const metadata: Metadata = { title: "Projects" };

const FILTERS: ProjectFilter[] = ["all", "visible", "hidden", "featured", "drafts"];

export default async function AdminProjectsPage({ searchParams }: PageProps<"/admin/projects">) {
  await requireAdminPage();
  const sp = await searchParams;
  const filter = FILTERS.includes(sp.filter as ProjectFilter) ? (sp.filter as ProjectFilter) : "all";
  const query = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const category = typeof sp.category === "string" ? sp.category : "";
  const sort = sp.sort === "updated" || sp.sort === "title" ? sp.sort : "order";
  const [projects, counts] = await Promise.all([
    listProjectsAdmin({ filter, query: query || undefined, category: category || undefined, sort }),
    projectCounts(),
  ]);
  return <ProjectsTable projects={projects} counts={counts} filter={filter} query={query} category={category} sort={sort} />;
}
