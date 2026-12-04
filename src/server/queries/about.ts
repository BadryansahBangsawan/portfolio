import "server-only";

import { asc, eq } from "drizzle-orm";
import { cache } from "react";

import { mediaUrl } from "@/lib/media";
import { getDb, schema } from "@/server/db";

type Locale = "en" | "id";
const pick = <T,>(locale: Locale, en: T, id: T) => (locale === "id" ? id : en);

export type Career = {
  id: number;
  position: string;
  company: string;
  industry: string | null;
  employmentType: string;
  workMode: string;
  location: string;
  startDate: string;
  endDate: string | null;
  link: string | null;
  logo: string | null;
  responsibilities: string[];
  lessons: string[];
  impact: string[];
};

export type Education = {
  id: number;
  school: string;
  major: string;
  degree: string;
  location: string;
  gpa: string | null;
  startYear: number;
  endYear: number | null;
  link: string | null;
  logo: string | null;
};

export const getCareers = cache(async (locale: Locale): Promise<Career[]> => {
  const rows = await getDb()
    .select()
    .from(schema.careers)
    .where(eq(schema.careers.isVisible, true))
    .orderBy(asc(schema.careers.sortOrder), asc(schema.careers.id));
  return rows.map((c) => ({
    id: c.id,
    position: pick(locale, c.positionEn, c.positionId),
    company: c.company,
    industry: pick(locale, c.industryEn, c.industryId),
    employmentType: pick(locale, c.employmentTypeEn, c.employmentTypeId),
    workMode: c.workMode,
    location: pick(locale, c.locationEn, c.locationId),
    startDate: c.startDate,
    endDate: c.endDate,
    link: c.link,
    logo: mediaUrl(c.logoKey),
    responsibilities: pick(locale, c.responsibilitiesEn, c.responsibilitiesId),
    lessons: pick(locale, c.lessonsEn, c.lessonsId),
    impact: pick(locale, c.impactEn, c.impactId),
  }));
});

export const getEducation = cache(async (locale: Locale): Promise<Education[]> => {
  const rows = await getDb()
    .select()
    .from(schema.education)
    .where(eq(schema.education.isVisible, true))
    .orderBy(asc(schema.education.sortOrder), asc(schema.education.id));
  return rows.map((e) => ({
    id: e.id,
    school: e.school,
    major: pick(locale, e.majorEn, e.majorId),
    degree: pick(locale, e.degreeEn, e.degreeId),
    location: pick(locale, e.locationEn, e.locationId),
    gpa: e.gpa,
    startYear: e.startYear,
    endYear: e.endYear,
    link: e.link,
    logo: mediaUrl(e.logoKey),
  }));
});

export const getStory = cache(async (locale: Locale): Promise<string[]> => {
  const rows = await getDb()
    .select({ paragraph: schema.storyBlocks.paragraph })
    .from(schema.storyBlocks)
    .where(eq(schema.storyBlocks.locale, locale))
    .orderBy(asc(schema.storyBlocks.sortOrder), asc(schema.storyBlocks.id));
  // The page renders its own signature, so drop legacy sign-off-only blocks.
  return rows
    .map((r) => r.paragraph.trim())
    .filter((p) => p && !/^(best regards|regards|salam( hangat)?|hormat saya)[,.!]?$/i.test(p));
});
