import "server-only";

import { eq } from "drizzle-orm";
import { cache } from "react";
import { z } from "zod";

import { getDb, schema } from "@/server/db";

const localized = z.object({ en: z.string(), id: z.string() });
const localizedList = z.object({ en: z.array(z.string()), id: z.array(z.string()) });

/**
 * Every site-wide JSON document stored in the `settings` table. Each key has
 * a zod schema with defaults taken from the Pencil design, so a missing or
 * partial row still yields a complete, typed value.
 */
/** A link rendered as an href: http(s) or a same-site path, never javascript: and the like. */
const linkOrNull = z
  .string()
  .refine((v) => /^https?:\/\//.test(v) || /^\/(?!\/)/.test(v), "Must start with http(s):// or /")
  .nullable();

export const settingsSchemas = {
  profile: z.object({
    firstName: z.string().default("Badryansah"),
    lastName: z.string().default("Bangsawan"),
    roles: localizedList.default({
      en: ["builds web platforms", "ships macOS apps"],
      id: ["membangun platform web", "merilis aplikasi macOS"],
    }),
    bio: localized.default({
      en: "A Software Engineer building fullstack web platforms and open-source macOS apps — from idea to production.",
      id: "Software Engineer yang membangun platform web fullstack dan aplikasi macOS open-source — dari ide sampai production.",
    }),
    location: z.string().default("Serui, Papua, Indonesia"),
    city: z.string().default("Serui"),
    timezone: z.string().default("Asia/Jayapura"),
    timezoneLabel: z.string().default("WIT"),
    workMode: z.string().default("Remote"),
    focus: z.string().default("Fullstack · macOS apps"),
    openToWork: z.boolean().default(true),
    statusText: localized.default({ en: "Open to work", id: "Terbuka untuk kerja" }),
    email: z.string().default("badryansah99@gmail.com"),
    /** Last item of the Journey timeline ("NOW"). */
    currentRole: z.string().default("Software Engineer"),
    currentRoleDetail: localized.default({
      en: "Fullstack web & macOS apps",
      id: "Web fullstack & aplikasi macOS",
    }),
  }),
  home: z.object({
    /** Order and visibility of the Home blocks (Admin → Home & Profile). */
    sections: z
      .array(
        z.object({
          id: z.enum(["hero", "glance", "work", "journey", "cta"]),
          enabled: z.boolean(),
        }),
      )
      .default([
        { id: "hero", enabled: true },
        { id: "glance", enabled: true },
        { id: "work", enabled: true },
        { id: "journey", enabled: true },
        { id: "cta", enabled: true },
      ]),
    /** Tech stack shown on Home; the first `highlighted` tools get the ember style. */
    stack: z
      .array(z.string())
      .default([
        "Next.js", "TypeScript", "React.js", "TailwindCSS", "Node.js", "Express.js", "Prisma", "Zod",
        "Go", "Laravel", "PHP", "PostgreSQL", "Supabase", "Docker", "Framer Motion", "TanStack",
        "Vite", "Astro.js", "ShadcnUI", "Redux", "Firebase", "MySQL", "Bun", "Jetpack Compose",
        "Swift", "JavaScript", "Vue.js", "Nest.js", "MongoDB", "React Hook Form", "Jest",
      ]),
    highlighted: z.number().int().min(0).default(2),
    smartTalkSuggestions: localizedList.default({
      en: ["His projects", "Experience", "Is he hiring?"],
      id: ["Proyeknya", "Pengalaman", "Lagi open kerja?"],
    }),
  }),
  smartTalk: z.object({
    enabled: z.boolean().default(true),
    systemPrompt: z
      .string()
      .default(
        [
          "You are Badry's portfolio assistant. Answer concisely and friendly.",
          "Mirror the user's language (Indonesian or English).",
          "Only answer about Badry's projects, skills, experience, and contact.",
          "If unsure, suggest the Contact page instead of guessing.",
        ].join("\n"),
      ),
    faq: z
      .array(z.object({ q: z.string(), a: z.string() }))
      .default([
        { q: "Is Badry open to work?", a: "Yes — open to remote roles and freelance projects." },
        { q: "How do I contact him?", a: "Email badryansah99@gmail.com or use the Contact page." },
      ]),
    /** Model id at the OpenAI-compatible gateway (OmniRoute). */
    model: z.string().default(""),
    temperature: z.number().min(0).max(1).default(0.4),
    /** Rough answer length budget in words. */
    maxWords: z.number().int().min(40).max(600).default(120),
    suggestions: localizedList.default({
      en: ["What projects has he built?", "Tell me about his experience", "Is he open to work?", "How can I contact him?"],
      id: ["Proyek apa saja yang sudah dibuat?", "Ceritakan pengalamannya", "Apakah dia terbuka untuk kerja?", "Bagaimana cara menghubunginya?"],
    }),
  }),
  chat: z.object({
    /** Closed rooms are read-only for visitors (Admin → Chat Room). */
    roomOpen: z.boolean().default(true),
    /** Lower-case words/phrases that auto-flag a message for review. */
    wordFilter: z.array(z.string()).default(["cheap followers", "bit.ly", "casino", "slot gacor"]),
    /** Answer "@cs" mentions with the Smart Talk AI. */
    botEnabled: z.boolean().default(true),
  }),
  /** OAuth result of Admin → Integrations → Spotify → Reconnect (never exposed over MCP). */
  spotify: z.object({
    refreshToken: z.string().nullable().default(null),
    connectedAt: z.number().nullable().default(null),
  }),
  mcp: z.object({
    /** Master switch for /api/mcp (Admin → MCP Server). */
    enabled: z.boolean().default(true),
  }),
  /** GitHub → draft projects (cron + Admin → Projects); never exposed over MCP. */
  githubImport: z.object({
    enabled: z.boolean().default(true),
    /** ISO date: public repos created after it import even without the "portfolio" topic. null = topic only. */
    newReposSince: z.string().nullable().default(null),
    lastRun: z.object({ at: z.string(), imported: z.number(), errors: z.number(), failed: z.array(z.string()).default([]) }).nullable().default(null),
  }),
  access: z.object({
    /** Extra Google accounts allowed into /admin (ADMIN_EMAILS is always allowed). */
    admins: z.array(z.email()).default([]),
  }),
  site: z.object({
    /** Visitors see a "back soon" page; admins can still browse. */
    maintenance: z.boolean().default(false),
    maintenanceMessage: localized.default({
      en: "Polishing a few things — back very soon.",
      id: "Sedang merapikan beberapa hal — segera kembali.",
    }),
    /** Where "/" sends visitors whose browser language isn't supported. */
    defaultLocale: z.enum(["en", "id"]).default("en"),
  }),
  seo: z.object({
    title: z.string().default("Badryansah Bangsawan — Software Engineer"),
    description: z.string().default("Personal website, portfolio, and projects of Badryansah Bangsawan."),
    keywords: z.array(z.string()).default(["badryansah", "badryansah bangsawan", "software engineer", "fullstack", "macOS apps"]),
    /** R2 media key or absolute URL for the 1200×630 share image. */
    ogImage: z.string().nullable().default(null),
  }),
  about: z.object({
    /** External or /media/… links for the About downloads (Admin → About → Files). */
    resumeUrl: linkOrNull.default("https://bit.ly/cv-badryansahbangsawan"),
    portfolioUrl: linkOrNull.default(null),
  }),
} as const;

export type SettingsKey = keyof typeof settingsSchemas;
export type Settings<K extends SettingsKey> = z.infer<(typeof settingsSchemas)[K]>;

/** Reads one settings document straight from D1 (no per-request cache), filling defaults. */
export const readSetting = async <K extends SettingsKey>(key: K): Promise<Settings<K>> => {
  const row = await getDb().query.settings.findFirst({
    where: eq(schema.settings.key, key),
  });
  const parsed = settingsSchemas[key].safeParse(row?.value ?? {});
  return (
    parsed.success ? parsed.data : settingsSchemas[key].parse({})
  ) as Settings<K>;
};

/** Reads one settings document (deduplicated per request), filling defaults. */
export const getSetting = cache(readSetting);

/** Validates and stores a settings document. */
export const setSetting = async <K extends SettingsKey>(
  key: K,
  value: Settings<K>,
) => {
  const data = settingsSchemas[key].parse(value);
  await getDb()
    .insert(schema.settings)
    .values({ key, value: data })
    .onConflictDoUpdate({
      target: schema.settings.key,
      set: { value: data, updatedAt: new Date() },
    });
  return data as Settings<K>;
};
