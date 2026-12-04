import { NextResponse } from "next/server";

import { routing } from "@/i18n/routing";
import { getSetting } from "@/server/settings";

/**
 * "/" has no page: send visitors to /id or /en from their browser language,
 * falling back to the default language chosen in Admin → Settings.
 */
export const GET = async (request: Request) => {
  const preferred = (request.headers.get("accept-language") ?? "")
    .split(",")
    .map((part) => part.split(";")[0].trim().slice(0, 2).toLowerCase());
  const match = preferred.find((lang) => (routing.locales as readonly string[]).includes(lang));
  const locale = match ?? (await getSetting("site")).defaultLocale;
  const url = new URL(`/${locale}`, request.url);
  url.search = new URL(request.url).search;
  return NextResponse.redirect(url, { status: 307, headers: { Vary: "Accept-Language" } });
};
