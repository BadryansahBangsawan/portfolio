import { getLocale, getTranslations } from "next-intl/server";

import { Reveal } from "@/components/motion/Reveal";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { Link } from "@/i18n/navigation";
import { getSetting } from "@/server/settings";

import { ChatCard } from "./glance/ChatCard";
import { GithubCard } from "./glance/GithubCard";
import { MonkeytypeCard } from "./glance/MonkeytypeCard";
import { SmartTalkCard } from "./glance/SmartTalkCard";
import { SpotifyCard } from "./glance/SpotifyCard";
import { StackCard } from "./glance/StackCard";

const EXAMPLES = {
  en: ["What stack does Badry use for web apps?", "Is Badry open to freelance work?", "What has he built for schools?"],
  id: ["Stack apa yang Badry pakai untuk web?", "Badry terbuka untuk freelance?", "Proyek apa yang dibuat untuk sekolah?"],
};

/** Home "At a Glance": live Spotify, GitHub, Monkeytype, stack, Smart Talk and chat. */
export const AtAGlance = async () => {
  const [t, locale, home] = await Promise.all([getTranslations("Home"), getLocale(), getSetting("home")]);
  const lang = locale === "id" ? "id" : "en";

  return (
    <section className="px-5 pt-14 lg:px-12 lg:py-[72px]">
      <div className="flex items-end justify-between gap-6">
        <SplitReveal
          as="h2"
          className="font-display text-[32px] leading-[1.05] font-semibold tracking-[-1px] text-text lg:text-[48px] lg:tracking-[-1.5px]"
        >
          {t("glanceTitle")}
        </SplitReveal>
        <Link href="/dashboard" className="hidden shrink-0 font-mono text-[13px] text-text-2 hover:text-text lg:block">
          {t("openDashboard")}
        </Link>
      </div>

      {/* Desktop: 380 | 176 | 440 | 300 columns (exact at 1440) so row A
          (380 · 632 · 300) and row B (572 · 440 · 300) share one grid. */}
      <Reveal
        stagger
        className="mt-5 grid grid-cols-2 gap-3 [grid-template-areas:'spot_spot''gh_gh''mt_chat''st_st''stack_stack'] lg:mt-7 lg:grid-cols-[380fr_176fr_440fr_300fr] lg:grid-rows-[320px_280px] lg:gap-4 lg:[grid-template-areas:'spot_gh_gh_mt''stack_stack_st_chat']"
      >
        <div className="[grid-area:spot]">
          <SpotifyCard />
        </div>
        <div className="[grid-area:gh]">
          <GithubCard />
        </div>
        <div className="[grid-area:mt]">
          <MonkeytypeCard />
        </div>
        <div className="[grid-area:stack]">
          <StackCard tools={home.stack} highlighted={home.highlighted} />
        </div>
        <div className="[grid-area:st]">
          <SmartTalkCard suggestions={home.smartTalkSuggestions[lang]} examples={EXAMPLES[lang]} />
        </div>
        <div className="[grid-area:chat]">
          <ChatCard />
        </div>
      </Reveal>

      <Link href="/dashboard" className="mt-4 inline-block font-mono text-[12px] text-text-2 lg:hidden">
        {t("openFullDashboard")}
      </Link>
    </section>
  );
};
