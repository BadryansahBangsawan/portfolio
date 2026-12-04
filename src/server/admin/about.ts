import "server-only";

import { asc, eq, max } from "drizzle-orm";
import { z } from "zod";

import { mediaUrl } from "@/lib/media";
import { getDb, schema } from "@/server/db";

const text = (maxLen: number) => z.string().trim().max(maxLen);
const list = z.array(z.string().trim().min(1).max(400)).max(20).default([]);
const month = z
  .string()
  .trim()
  .regex(/^\d{4}(-\d{1,2}){0,2}$/, "Use YYYY-MM");
const keyOrNull = z
  .string()
  .trim()
  .max(300)
  .transform((v) => v.replace(/^\/media\//, "") || null)
  .nullable()
  .default(null);
const urlOrNull = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !v || /^https?:\/\//.test(v), "Must start with http(s)://")
  .transform((v) => v || null)
  .nullable()
  .default(null);

export const CareerInput = z.object({
  positionEn: text(120).min(2),
  positionId: text(120).min(2),
  company: text(120).min(2),
  industryEn: text(80).nullable().default(null),
  industryId: text(80).nullable().default(null),
  employmentTypeEn: text(40).min(2),
  employmentTypeId: text(40).min(2),
  workMode: text(40).min(2),
  locationEn: text(120).min(2),
  locationId: text(120).min(2),
  startDate: month,
  endDate: month.nullable().default(null),
  link: urlOrNull,
  logoKey: keyOrNull,
  responsibilitiesEn: list,
  responsibilitiesId: list,
  lessonsEn: list,
  lessonsId: list,
  impactEn: list,
  impactId: list,
  isVisible: z.boolean().default(true),
});
export type CareerInput = z.input<typeof CareerInput>;

export const EducationInput = z.object({
  school: text(120).min(2),
  majorEn: text(120).min(2),
  majorId: text(120).min(2),
  degreeEn: text(80).min(2),
  degreeId: text(80).min(2),
  locationEn: text(120).min(2),
  locationId: text(120).min(2),
  gpa: text(20).nullable().default(null),
  startYear: z.number().int().min(1990).max(2100),
  endYear: z.number().int().min(1990).max(2100).nullable().default(null),
  link: urlOrNull,
  logoKey: keyOrNull,
  isVisible: z.boolean().default(true),
});
export type EducationInput = z.input<typeof EducationInput>;

export const StoryInput = z.object({
  locale: z.enum(["en", "id"]),
  paragraphs: z.array(z.string().trim().min(1).max(2000)).max(30),
});

export class AboutError extends Error {}

const withLogo = <T extends { logoKey: string | null }>(row: T) => ({ ...row, logo: mediaUrl(row.logoKey) });

export const getAboutAdmin = async () => {
  const db = getDb();
  const [story, careers, education] = await Promise.all([
    db.select().from(schema.storyBlocks).orderBy(asc(schema.storyBlocks.locale), asc(schema.storyBlocks.sortOrder), asc(schema.storyBlocks.id)),
    db.select().from(schema.careers).orderBy(asc(schema.careers.sortOrder), asc(schema.careers.id)),
    db.select().from(schema.education).orderBy(asc(schema.education.sortOrder), asc(schema.education.id)),
  ]);
  return {
    story: {
      en: story.filter((s) => s.locale === "en").map((s) => s.paragraph),
      id: story.filter((s) => s.locale === "id").map((s) => s.paragraph),
    },
    careers: careers.map(withLogo),
    education: education.map(withLogo),
  };
};
export type AboutAdmin = Awaited<ReturnType<typeof getAboutAdmin>>;

/** Replaces all story paragraphs of one locale (order = array order). */
export const saveStory = async (input: z.input<typeof StoryInput>) => {
  const { locale, paragraphs } = StoryInput.parse(input);
  const db = getDb();
  const del = db.delete(schema.storyBlocks).where(eq(schema.storyBlocks.locale, locale));
  const inserts = paragraphs.map((paragraph, i) => db.insert(schema.storyBlocks).values({ locale, paragraph, sortOrder: i + 1 }));
  await db.batch([del, ...inserts]);
  return paragraphs.length;
};

export const createCareer = async (input: CareerInput) => {
  const data = CareerInput.parse(input);
  const db = getDb();
  const [{ last }] = await db.select({ last: max(schema.careers.sortOrder) }).from(schema.careers);
  const [row] = await db.insert(schema.careers).values({ ...data, sortOrder: (last ?? 0) + 1 }).returning();
  return withLogo(row);
};

export const updateCareer = async (id: number, input: Partial<CareerInput>) => {
  const db = getDb();
  const current = await db.query.careers.findFirst({ where: eq(schema.careers.id, id) });
  if (!current) throw new AboutError("Career entry not found");
  const data = CareerInput.parse({ ...current, ...input });
  const [row] = await db.update(schema.careers).set(data).where(eq(schema.careers.id, id)).returning();
  return withLogo(row);
};

export const deleteCareer = async (id: number) => {
  const [row] = await getDb().delete(schema.careers).where(eq(schema.careers.id, id)).returning();
  if (!row) throw new AboutError("Career entry not found");
  return row;
};

export const createEducation = async (input: EducationInput) => {
  const data = EducationInput.parse(input);
  const db = getDb();
  const [{ last }] = await db.select({ last: max(schema.education.sortOrder) }).from(schema.education);
  const [row] = await db.insert(schema.education).values({ ...data, sortOrder: (last ?? 0) + 1 }).returning();
  return withLogo(row);
};

export const updateEducation = async (id: number, input: Partial<EducationInput>) => {
  const db = getDb();
  const current = await db.query.education.findFirst({ where: eq(schema.education.id, id) });
  if (!current) throw new AboutError("Education entry not found");
  const data = EducationInput.parse({ ...current, ...input });
  const [row] = await db.update(schema.education).set(data).where(eq(schema.education.id, id)).returning();
  return withLogo(row);
};

export const deleteEducation = async (id: number) => {
  const [row] = await getDb().delete(schema.education).where(eq(schema.education.id, id)).returning();
  if (!row) throw new AboutError("Education entry not found");
  return row;
};

/** New order for careers or education (ids in display order). */
export const reorderAbout = async (kind: "careers" | "education", ids: number[]) => {
  const db = getDb();
  const table = kind === "careers" ? schema.careers : schema.education;
  const [first, ...rest] = ids.map((id, i) => db.update(table).set({ sortOrder: i + 1 }).where(eq(table.id, id)));
  if (first) await db.batch([first, ...rest]);
};
