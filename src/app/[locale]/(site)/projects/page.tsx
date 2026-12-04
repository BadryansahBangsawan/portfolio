import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Reveal } from "@/components/motion/Reveal";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { ContactCta } from "@/components/site/ContactCta";
import { ProjectsBrowser } from "@/features/projects/ProjectsBrowser";
import { categoryCounts, getPublishedProjects } from "@/server/queries/projects";

export const generateMetadata = async ({ params }: PageProps<"/[locale]/projects">): Promise<Metadata> => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Projects" });
  return { title: t("metaTitle"), description: t("metaDescription") };
};

export default async function ProjectsPage({ params }: PageProps<"/[locale]/projects">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, projects] = await Promise.all([getTranslations("Projects"), getPublishedProjects()]);

  return (
    <>
      <header className="flex flex-col gap-[18px] px-5 pt-8 pb-7 lg:flex-row lg:items-end lg:justify-between lg:px-12 lg:pt-[88px] lg:pb-12">
        <SplitReveal
          as="h1"
          immediate
          className="font-display text-[52px] leading-[0.98] font-bold tracking-[-2.4px] text-text lg:text-[112px] lg:leading-[0.95] lg:tracking-[-5px]"
        >
          {t("titleL1")}
          <br />
          <span className="font-serif font-normal tracking-[-1px] italic lg:tracking-[-2px]">{t("titleL2")}</span>
        </SplitReveal>
        <Reveal immediate delay={0.4} as="p" className="max-w-[380px] text-[15px] leading-[1.6] text-text-2 lg:text-[17px]">
          {t("desc")}
        </Reveal>
      </header>
      <ProjectsBrowser projects={projects} categories={categoryCounts(projects)} />
      <div className="pt-24 lg:pt-[120px]">
        <ContactCta mobile={false} />
      </div>
    </>
  );
}
