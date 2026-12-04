import { getLocale, getTranslations } from "next-intl/server";

import { CountUp } from "@/components/motion/CountUp";
import { GithubIcon } from "@/components/ui/BrandIcons";
import { GITHUB_USERNAME, getContributions } from "@/server/integrations/github";

import { GlanceCard } from "./GlanceCard";
import { Heatmap, HeatmapLegend } from "./Heatmap";

export const GithubCard = async () => {
  const [t, locale, data] = await Promise.all([getTranslations("Home"), getLocale(), getContributions()]);
  const numberLocale = locale === "id" ? "id-ID" : "en-US";

  return (
    <GlanceCard
      icon={<GithubIcon />}
      caption={t("github", { username: GITHUB_USERNAME })}
      right={new Date().getFullYear()}
      className="lg:h-full"
    >
      {data ? (
        <>
          <div className="flex items-end gap-2 lg:gap-3">
            <CountUp
              value={data.total}
              locale={numberLocale}
              className="font-display text-[34px] leading-none font-semibold tracking-[-1px] text-text lg:text-[44px] lg:tracking-[-1.5px]"
            />
            <span className="pb-1 text-[13px] text-text-2 lg:text-[14px]">{t("contributions")}</span>
          </div>
          {/* 18 weeks fit the phone card, 30 the desktop one (as designed). */}
          <Heatmap weeks={data.weeks.slice(-18)} className="lg:hidden" />
          <Heatmap weeks={data.weeks.slice(-30)} className="hidden flex-1 lg:flex" />
          <HeatmapLegend less={t("less")} more={t("more")} />
        </>
      ) : (
        <p className="text-[14px] text-text-2">{t("githubUnavailable")}</p>
      )}
    </GlanceCard>
  );
};
