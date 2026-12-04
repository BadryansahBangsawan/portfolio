import { getTranslations, setRequestLocale } from "next-intl/server";

import { CommandPalette, type PaletteLink } from "@/components/site/CommandPalette";
import { FloatingDock } from "@/components/site/FloatingDock";
import { Glow } from "@/components/site/Glow";
import { ListenAlongProvider } from "@/components/site/ListenAlong";
import { Maintenance } from "@/components/site/Maintenance";
import { MobileDock } from "@/components/site/MobileDock";
import type { StatusInfo } from "@/components/site/StatusPill";
import { MobileTopBar, TopBar } from "@/components/site/TopBar";
import { getSessionUser } from "@/server/auth/session";
import { getSocialLinks } from "@/server/queries/social";
import { getSetting } from "@/server/settings";

export const dynamic = "force-dynamic";

const LINK_LABEL: Record<string, string> = {
  email: "Email",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  github: "GitHub",
};

export default async function SiteLayout({ children, params }: LayoutProps<"/[locale]">) {
  // Layouts render in parallel and there is no middleware, so every layout
  // that reads translations must set the request locale itself.
  const { locale } = await params;
  setRequestLocale(locale);
  const [profile, social, site, user, t] = await Promise.all([
    getSetting("profile"),
    getSocialLinks(),
    getSetting("site"),
    getSessionUser(),
    getTranslations("Maintenance"),
  ]);
  const lang = locale === "id" ? "id" : "en";

  if (site.maintenance && !user?.isAdmin) {
    return <Maintenance message={site.maintenanceMessage[lang]} email={profile.email} />;
  }

  const status: StatusInfo = {
    text: profile.statusText[lang],
    city: profile.city,
    timezone: profile.timezone,
    timezoneLabel: profile.timezoneLabel,
    openToWork: profile.openToWork,
  };
  const links: PaletteLink[] = social.map((s) => ({
    label: LINK_LABEL[s.name] ?? s.name,
    hint: s.handle ?? "",
    href: s.href,
    icon: s.name,
  }));

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip">
      <Glow />
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-text focus:px-4 focus:py-2 focus:text-bg"
      >
        Skip to content
      </a>
      {site.maintenance && (
        <p className="relative z-40 bg-accent px-5 py-2 text-center font-mono text-[12px] text-on-accent">{t("admin")}</p>
      )}
      <ListenAlongProvider>
        <TopBar status={status} />
        <MobileTopBar status={status} />
        <main id="content">{children}</main>
        <FloatingDock />
        <MobileDock />
        <CommandPalette links={links} />
      </ListenAlongProvider>
    </div>
  );
}
