import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProjectEditor } from "@/features/admin/projects/ProjectEditor";
import { getProjectAdmin, projectCounts } from "@/server/admin/projects";
import { requireAdminPage } from "@/server/auth/session";

export const metadata: Metadata = { title: "Edit project" };

export default async function ProjectEditorPage({ params }: PageProps<"/admin/projects/[id]">) {
  await requireAdminPage();
  const { id } = await params;
  const isNew = id === "new";
  if (!isNew && !/^\d+$/.test(id)) notFound();
  const [project, counts] = await Promise.all([isNew ? null : getProjectAdmin(Number(id)), projectCounts()]);
  if (!isNew && !project) notFound();
  return <ProjectEditor key={project?.id ?? "new"} project={project} categories={counts.categories} />;
}
