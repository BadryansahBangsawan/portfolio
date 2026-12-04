"use server";

import { revalidatePath } from "next/cache";

import {
  createCareer,
  createEducation,
  deleteCareer,
  deleteEducation,
  reorderAbout,
  saveStory,
  updateCareer,
  updateEducation,
  type CareerInput,
  type EducationInput,
} from "@/server/admin/about";
import { adminAction } from "@/server/admin/guard";
import { getSetting, setSetting } from "@/server/settings";

const refresh = () => {
  revalidatePath("/admin/about");
  revalidatePath("/[locale]/about", "page");
  revalidatePath("/[locale]", "page");
};

export const saveStoryAction = async (locale: "en" | "id", paragraphs: string[]) =>
  adminAction(
    () => ({ action: `Updated ${locale.toUpperCase()} story`, target: `${paragraphs.length} paragraphs` }),
    async () => {
      await saveStory({ locale, paragraphs });
      refresh();
    },
  );

export const saveCareerAction = async (id: number | null, input: CareerInput) =>
  adminAction(
    () => ({ action: id ? "Updated career entry" : "Added career entry", target: input.positionEn }),
    async () => {
      const row = id ? await updateCareer(id, input) : await createCareer(input);
      refresh();
      return row.id;
    },
  );

export const deleteCareerAction = async (id: number) =>
  adminAction(
    () => ({ action: "Deleted career entry", target: String(id) }),
    async () => {
      await deleteCareer(id);
      refresh();
    },
  );

export const saveEducationAction = async (id: number | null, input: EducationInput) =>
  adminAction(
    () => ({ action: id ? "Updated education entry" : "Added education entry", target: input.school }),
    async () => {
      const row = id ? await updateEducation(id, input) : await createEducation(input);
      refresh();
      return row.id;
    },
  );

export const deleteEducationAction = async (id: number) =>
  adminAction(
    () => ({ action: "Deleted education entry", target: String(id) }),
    async () => {
      await deleteEducation(id);
      refresh();
    },
  );

export const reorderAboutAction = async (kind: "careers" | "education", ids: number[]) =>
  adminAction(null, async () => {
    await reorderAbout(kind, ids);
    refresh();
  });

export const saveFilesAction = async (resumeUrl: string | null, portfolioUrl: string | null) =>
  adminAction(
    () => ({ action: "Updated About downloads" }),
    async () => {
      const current = await getSetting("about");
      await setSetting("about", { ...current, resumeUrl: resumeUrl || null, portfolioUrl: portfolioUrl || null });
      refresh();
    },
  );
