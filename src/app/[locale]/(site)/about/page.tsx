import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Reveal } from "@/components/motion/Reveal";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { ContactCta } from "@/components/site/ContactCta";
import { AboutNav } from "@/features/about/AboutNav";
import { CareerList } from "@/features/about/CareerList";
import { DownloadButtons } from "@/features/about/DownloadButtons";
import { EducationList } from "@/features/about/EducationList";
import { SignOff } from "@/features/about/SignOff";
import { getCareers, getEducation, getStory } from "@/server/queries/about";
import { getSetting } from "@/server/settings";

export const generateMetadata = async ({ params }: PageProps<"/[locale]/about">): Promise<Metadata> => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "About" });
  return { title: t("metaTitle"), description: t("metaDescription") };
};

const SectionTitle = ({ title, sub }: { title: string; sub?: string }) => (
  <div className="flex items-end justify-between gap-6">
    <SplitReveal
      as="h2"
      className="font-display text-[32px] font-semibold tracking-[-1px] text-text lg:text-[48px] lg:tracking-[-1.5px]"
    >
      {title}
    </SplitReveal>
    {sub && <p className="hidden font-mono text-[13px] text-text-3 lg:block">{sub}</p>}
  </div>
);

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const lang = locale === "id" ? "id" : "en";

  const [t, story, careers, education, about, profile] = await Promise.all([
    getTranslations("About"),
    getStory(lang),
    getCareers(lang),
    getEducation(lang),
    getSetting("about"),
    getSetting("profile"),
  ]);
  const [lead, ...paragraphs] = story;
  const downloads = {
    resumeUrl: about.resumeUrl,
    portfolioUrl: about.portfolioUrl,
    resumeLabel: t("downloadResume"),
    portfolioLabel: t("portfolioPdf"),
  };

  return (
    <>
      <header className="flex flex-col gap-5 px-5 pt-8 lg:flex-row lg:items-end lg:justify-between lg:px-12 lg:pt-[88px] lg:pb-16">
        <SplitReveal
          as="h1"
          immediate
          className="font-display text-[52px] leading-[0.98] font-bold tracking-[-2.4px] text-text lg:text-[112px] lg:leading-[0.95] lg:tracking-[-5px]"
        >
          {t("titleL1")}
          <br />
          <span className="font-serif font-normal tracking-[-1px] italic lg:tracking-[-2px]">{t("titleL2")}</span>
        </SplitReveal>
        <Reveal immediate delay={0.5}>
          <DownloadButtons {...downloads} stretch />
        </Reveal>
      </header>

      <div className="px-5 pt-6 lg:flex lg:gap-24 lg:border-t lg:border-border lg:px-12 lg:pt-12">
        <AboutNav
          sections={[
            { id: "story", label: t("story") },
            { id: "career", label: t("career") },
            { id: "education", label: t("education") },
            { id: "resume", label: t("resume") },
          ]}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-12 pt-6 lg:gap-[120px] lg:pt-0">
          <section id="story" className="flex max-w-[760px] scroll-mt-28 flex-col gap-5 lg:gap-7">
            {lead && (
              <SplitReveal
                as="p"
                by="lines"
                className="font-display text-[24px] leading-[1.3] font-medium tracking-[-0.5px] text-text lg:text-[34px] lg:leading-[1.25] lg:tracking-[-0.8px]"
              >
                {lead}
              </SplitReveal>
            )}
            {paragraphs.map((p) => (
              <Reveal key={p} as="p" className="text-[16px] leading-[1.7] text-text-2 lg:text-[18px]">
                {p}
              </Reveal>
            ))}
            <SignOff regards={t("bestRegards")} name={`${profile.firstName} ${profile.lastName}`} />
          </section>

          <section id="career" className="flex scroll-mt-28 flex-col gap-3.5 lg:gap-7">
            <SectionTitle title={t("career")} sub={t("careerSub")} />
            <CareerList careers={careers} locale={lang} />
          </section>

          <section id="education" className="flex scroll-mt-28 flex-col gap-3.5 lg:gap-7">
            <SectionTitle title={t("education")} sub={t("educationSub")} />
            <EducationList items={education} present={t("present")} visitLabel={t("visitSchool")} />
          </section>

          <section
            id="resume"
            className="flex scroll-mt-28 flex-col gap-4 rounded-[24px] border border-border p-[22px] lg:flex-row lg:items-center lg:gap-8 lg:p-9"
            style={{ background: "radial-gradient(160% 160% at 100% 0%, var(--accent-soft) 0%, var(--surface) 70%)" }}
          >
            <div className="flex flex-1 flex-col gap-2.5">
              <h2 className="font-display text-[24px] font-semibold tracking-[-0.6px] text-text lg:text-[32px] lg:tracking-[-1px]">
                {t("resumeTitle")}
              </h2>
              <p className="hidden text-[16px] text-text-2 lg:block">{t("resumeSub")}</p>
            </div>
            <DownloadButtons {...downloads} className="max-lg:[&>a:nth-child(2)]:hidden" stretch />
          </section>
        </div>
      </div>

      <div className="lg:pt-[120px]">
        <ContactCta mobile={false} />
      </div>
    </>
  );
}
