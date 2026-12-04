"use server";

import { revalidatePath } from "next/cache";

import { adminAction } from "@/server/admin/guard";
import { listMedia, type MediaFolder } from "@/server/admin/media";
import {
  bulkProjects,
  createProject,
  deleteProject,
  duplicateProject,
  reorderProjects,
  updateProject,
  type BulkAction,
  type ProjectInput,
} from "@/server/admin/projects";

const refresh = () => {
  revalidatePath("/admin/projects");
  revalidatePath("/[locale]/projects", "page");
  revalidatePath("/[locale]", "page");
};

export const saveProject = async (id: number | null, input: ProjectInput) =>
  adminAction(
    () => ({ action: id ? "Updated project" : "Created project", target: input.title }),
    async () => {
      const project = id ? await updateProject(id, input) : await createProject(input);
      refresh();
      return { id: project.id, slug: project.slug, updatedAt: project.updatedAt.getTime() };
    },
  );

export const setProjectFlags = async (id: number, flags: Partial<Pick<ProjectInput, "isVisible" | "isFeatured" | "isDraft">>, title: string) =>
  adminAction(
    () => ({
      action:
        flags.isVisible === false ? "Hid project from public list" : flags.isVisible ? "Showed project" : flags.isFeatured ? "Featured project" : "Updated project",
      target: title,
    }),
    async () => {
      await updateProject(id, flags);
      refresh();
    },
  );

export const removeProject = async (id: number) =>
  adminAction(
    () => ({ action: "Deleted project", target: String(id) }),
    async () => {
      const p = await deleteProject(id);
      refresh();
      return p.title;
    },
  );

export const copyProject = async (id: number) =>
  adminAction(
    () => ({ action: "Duplicated project", target: String(id) }),
    async () => {
      const p = await duplicateProject(id);
      refresh();
      return p.id;
    },
  );

export const saveProjectOrder = async (ids: number[]) =>
  adminAction(
    () => ({ action: "Reordered projects" }),
    async () => {
      await reorderProjects(ids);
      refresh();
    },
  );

export const bulkProjectAction = async (ids: number[], action: BulkAction) =>
  adminAction(
    () => ({ action: `Bulk ${action} projects`, target: `${ids.length} selected` }),
    async () => {
      const n = await bulkProjects(ids, action);
      refresh();
      return n;
    },
  );

/** For the media picker in the editor. */
export const pickableMedia = async (folder?: MediaFolder) =>
  adminAction(null, async () =>
    (await listMedia({ folder })).filter((m) => m.contentType.startsWith("image/")).map((m) => ({ key: m.key, url: m.url, filename: m.filename, alt: m.alt })),
  );
