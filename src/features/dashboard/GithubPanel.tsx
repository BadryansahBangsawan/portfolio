import { getLocale, getTranslations } from "next-intl/server";

import { CountUp } from "@/components/motion/CountUp";
import { GithubIcon } from "@/components/ui/BrandIcons";
import { GITHUB_USERNAME, getContributions } from "@/server/integrations/github";

import { ContributionCalendar } from "./ContributionCalendar";
import { Panel, StatTile } from "./Panel";

export const GithubPanel = async () => {
  const [t, locale, data] = await Promise.all([getTranslations("Dashboard"), getLocale(), getContributions()]);
  const numberLocale = locale === "id" ? "id-ID" : "en-US";

  return (
    <Panel
      icon={<GithubIcon />}
      title={t("githubTitle")}
      sub={t("githubSub")}
      right={
        <a href={`https://github.com/${GITHUB_USERNAME}`} target="_blank" rel="noreferrer" className="hidden font-mono text-[12px] text-text-3 hover:text-text md:block">
          @{GITHUB_USERNAME} ↗
        </a>
      }
    >
      {data ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={t("total")} value={<CountUp value={data.total} locale={numberLocale} />} accent />
            <StatTile label={t("thisWeek")} value={<CountUp value={data.thisWeek} locale={numberLocale} />} />
            <StatTile label={t("best")} value={<CountUp value={data.best} locale={numberLocale} />} unit={t("perDay")} />
            <StatTile label={t("average")} value={<CountUp value={data.average} locale={numberLocale} decimals={1} />} unit={t("perDay")} />
          </div>
          <ContributionCalendar weeks={data.weeks.slice(-52)} />
        </>
      ) : (
        <p className="text-[14px] text-text-2">{t("unavailable")}</p>
      )}
    </Panel>
  );
};
