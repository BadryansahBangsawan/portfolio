import { getLocale, getTranslations } from "next-intl/server";

import { SplitReveal } from "@/components/motion/SplitReveal";
import { Link } from "@/i18n/navigation";
import { parseLooseDate } from "@/lib/dates";
import { getCareers, getEducation } from "@/server/queries/about";
import { getSetting } from "@/server/settings";

import { JourneyTimeline, type JourneyItem } from "./JourneyTimeline";

const year = (value: string) => parseLooseDate(value).getUTCFullYear();
const monYear = (value: string, locale: string) =>
  parseLooseDate(value)
    .toLocaleDateString(locale === "id" ? "id-ID" : "en-US", { month: "short", year: "numeric", timeZone: "UTC" })
    .replace(".", "")
    .toUpperCase();

/** Home "Journey": careers + education + current role on one timeline. */
export const Journey = async () => {
  const [t, locale] = await Promise.all([getTranslations("Home"), getLocale()]);
  const lang = locale === "id" ? "id" : "en";
  const [careers, education, profile] = await Promise.all([getCareers(lang), getEducation(lang), getSetting("profile")]);
  const now = t("now").toUpperCase();

  const items: (JourneyItem & { sort: number })[] = [
    ...careers.map((c) => ({
      key: `career-${c.id}`,
      date: c.endDate ? `${monYear(c.startDate, lang)} – ${monYear(c.endDate, lang)}` : `${year(c.startDate)} → ${now}`,
      title: c.position,
      detail: [c.company, c.workMode, c.employmentType].filter(Boolean).join(" · "),
      sort: parseLooseDate(c.startDate).getTime(),
    })),
    ...education.map((e) => ({
      key: `edu-${e.id}`,
      date: e.endYear && e.endYear <= new Date().getFullYear() ? `${e.startYear} – ${e.endYear}` : `${e.startYear} → ${now}`,
      title: e.major,
      detail: e.school,
      sort: Date.UTC(e.startYear, 0, 1),
    })),
  ].sort((a, b) => a.sort - b.sort);

  items.push({
    key: "now",
    date: now,
    title: profile.currentRole,
    detail: profile.currentRoleDetail[lang],
    current: true,
    sort: Number.MAX_SAFE_INTEGER,
  });

  return (
    <section className="px-5 pt-14 lg:px-12 lg:pt-[72px] lg:pb-20">
      <div className="flex items-end justify-between gap-6">
        <SplitReveal
          as="h2"
          className="font-display text-[32px] leading-[1.05] font-semibold tracking-[-1px] text-text lg:text-[48px] lg:tracking-[-1.5px]"
        >
          {t("journeyTitle")}
        </SplitReveal>
        <Link href="/about" className="hidden shrink-0 font-mono text-[13px] text-text-2 hover:text-text lg:block">
          {t("fullStory")}
        </Link>
      </div>
      <JourneyTimeline items={items} />
      <Link href="/about" className="mt-5 inline-block font-mono text-[12px] text-text-2 lg:hidden">
        {t("fullStory")}
      </Link>
    </section>
  );
};
