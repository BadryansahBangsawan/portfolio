import "server-only";

import { asc } from "drizzle-orm";
import { z } from "zod";

import { mediaUrl } from "@/lib/media";
import { ownerEmails } from "@/server/auth/session";
import { getDb, schema } from "@/server/db";
import { getSetting, setSetting, type Settings } from "@/server/settings";

/** Platforms the Contact cards, CTA, footer and ⌘K palette know how to render. */
const SOCIAL_PLATFORMS = ["email", "instagram", "linkedin", "github"] as const;

export const SocialLinkInput = z.object({
  name: z.enum(SOCIAL_PLATFORMS),
  handle: z
    .string()
    .trim()
    .max(80)
    .transform((v) => v || null)
    .nullable()
    .default(null),
  href: z
    .string()
    .trim()
    .max(300)
    .refine((v) => /^(https:\/\/|mailto:)/.test(v), "Must start with https:// or mailto:"),
  isVisible: z.boolean().default(true),
});
export type SocialLinkInput = z.input<typeof SocialLinkInput>;

const SocialLinksInput = z
  .array(SocialLinkInput)
  .max(SOCIAL_PLATFORMS.length)
  .refine((links) => new Set(links.map((l) => l.name)).size === links.length, "Each platform can only be added once");

export const getSettingsAdmin = async () => {
  const [social, seo, access, site] = await Promise.all([
    getDb().select().from(schema.socialLinks).orderBy(asc(schema.socialLinks.sortOrder), asc(schema.socialLinks.id)),
    getSetting("seo"),
    getSetting("access"),
    getSetting("site"),
  ]);
  return {
    social: social.map(({ name, handle, href, isVisible }) => ({ name: name as SocialLinkInput["name"], handle, href, isVisible })),
    seo,
    ogImageUrl: seo.ogImage ? (seo.ogImage.startsWith("http") ? seo.ogImage : mediaUrl(seo.ogImage)) : null,
    owners: ownerEmails(),
    admins: access.admins,
    site,
  };
};
export type SettingsAdmin = Awaited<ReturnType<typeof getSettingsAdmin>>;

/** Replaces all social links; array order is display order. */
export const saveSocialLinks = async (input: SocialLinkInput[]) => {
  const links = SocialLinksInput.parse(input);
  const db = getDb();
  await db.batch([
    db.delete(schema.socialLinks),
    ...links.map((l, i) => db.insert(schema.socialLinks).values({ ...l, sortOrder: i + 1 })),
  ]);
};

/** Invited admins: lower-cased, de-duplicated, owners left out (they come from ADMIN_EMAILS). */
export const saveAdmins = async (emails: string[]) => {
  const owners = new Set(ownerEmails());
  const admins = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))].filter((e) => !owners.has(e));
  return setSetting("access", { admins });
};

export const saveSeo = async (seo: Settings<"seo">) =>
  setSetting("seo", {
    ...seo,
    ogImage: seo.ogImage?.replace(/^\/media\//, "") || null,
    keywords: [...new Set(seo.keywords.map((k) => k.trim()).filter(Boolean))],
  });

export const saveSiteOptions = async (patch: Partial<Settings<"site">>) =>
  setSetting("site", { ...(await getSetting("site")), ...patch });
