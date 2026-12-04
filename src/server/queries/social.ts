import "server-only";

import { asc, eq } from "drizzle-orm";
import { cache } from "react";

import { getDb, schema } from "@/server/db";

export type SocialLink = {
  name: string;
  handle: string | null;
  href: string;
};

/** Visible social links in display order (Contact, CTA, footer, palette). */
export const getSocialLinks = cache(async (): Promise<SocialLink[]> =>
  getDb()
    .select({
      name: schema.socialLinks.name,
      handle: schema.socialLinks.handle,
      href: schema.socialLinks.href,
    })
    .from(schema.socialLinks)
    .where(eq(schema.socialLinks.isVisible, true))
    .orderBy(asc(schema.socialLinks.sortOrder), asc(schema.socialLinks.id)),
);
