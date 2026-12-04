import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { ContactCta } from "@/components/site/ContactCta";
import { AtAGlance } from "@/features/home/AtAGlance";
import { Hero } from "@/features/home/Hero";
import { Journey } from "@/features/home/Journey";
import { SelectedWork } from "@/features/home/SelectedWork";
import { categoryCounts, getPublishedProjects } from "@/server/queries/projects";
import { getSetting } from "@/server/settings";

// The SEO title from Admin → Settings, without the "· Name" page template.
export const generateMetadata = async (): Promise<Metadata> => ({
  title: { absolute: (await getSetting("seo")).title },
  alternates: { languages: { en: "/en", id: "/id" } },
});

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const lang = locale === "id" ? "id" : "en";

  const [profile, home, projects] = await Promise.all([
    getSetting("profile"),
    getSetting("home"),
    getPublishedProjects(),
  ]);

  const sections: Record<(typeof home.sections)[number]["id"], () => ReactNode> = {
    hero: () => (
      <Hero
        firstName={profile.firstName}
        lastName={profile.lastName}
        roles={profile.roles[lang]}
        bio={profile.bio[lang]}
        location={profile.location}
        workMode={profile.workMode}
        focus={profile.focus}
      />
    ),
    glance: () => <AtAGlance />,
    work: () => <SelectedWork projects={projects} categories={categoryCounts(projects)} />,
    journey: () => <Journey />,
    cta: () => <ContactCta />,
  };

  return (
    <>
      {home.sections
        .filter((s) => s.enabled)
        .map((s) => (
          <div key={s.id}>{sections[s.id]()}</div>
        ))}
    </>
  );
}
