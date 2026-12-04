"use client";

import { getPathname } from "@/i18n/navigation";

/**
 * Switches language with a full page load. The [locale] root layout holds the
 * pre-paint theme/motion scripts; re-rendering it client-side would re-emit
 * them, so a document navigation is the clean (and rare) path.
 */
export const switchLocale = (pathname: string, locale: string) => {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional document navigation, see above
  window.location.assign(
    `${getPathname({ href: pathname, locale })}${window.location.search}`,
  );
};
