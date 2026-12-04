import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Reveal } from "@/components/motion/Reveal";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { Footer } from "@/components/site/Footer";
import { GithubPanel } from "@/features/dashboard/GithubPanel";
import { MonkeytypePanel } from "@/features/dashboard/MonkeytypePanel";
import { SpotifyPanel } from "@/features/dashboard/SpotifyPanel";

export const generateMetadata = async ({ params }: PageProps<"/[locale]/dashboard">): Promise<Metadata> => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Dashboard" });
  return { title: t("metaTitle"), description: t("desc") };
};

export default async function DashboardPage({ params }: PageProps<"/[locale]/dashboard">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Dashboard");

  return (
    <>
      <header className="flex flex-col gap-[18px] px-5 pt-8 pb-7 lg:flex-row lg:items-end lg:justify-between lg:px-12 lg:pt-[88px] lg:pb-14">
        <div className="flex flex-col gap-5 lg:gap-6">
          <span className="flex w-fit items-center gap-1.5 rounded-full bg-[#22C55E1F] px-2.5 py-1 font-mono text-[11px] text-[#22C55E] uppercase">
            <span className="size-1.5 animate-pulse rounded-full bg-[#22C55E]" /> {t("live")}
          </span>
          <SplitReveal
            as="h1"
            immediate
            className="font-display text-[52px] leading-[0.98] font-bold tracking-[-2.4px] text-text lg:text-[112px] lg:leading-[0.95] lg:tracking-[-5px]"
          >
            {t("titleL1")}
            <br />
            <span className="font-serif font-normal tracking-[-1px] italic lg:tracking-[-2px]">{t("titleL2")}</span>
          </SplitReveal>
        </div>
        <Reveal immediate delay={0.4} as="p" className="max-w-[400px] text-[15px] leading-[1.6] text-text-2 lg:text-[17px]">
          {t("desc")}
        </Reveal>
      </header>
      <div className="flex flex-col gap-4 px-5 lg:gap-6 lg:px-12">
        <Reveal immediate delay={0.2}>
          <SpotifyPanel />
        </Reveal>
        <Reveal>
          <GithubPanel />
        </Reveal>
        <Reveal>
          <MonkeytypePanel />
        </Reveal>
      </div>
      <Footer />
    </>
  );
}
