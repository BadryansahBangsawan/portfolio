import { Keyboard } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { CountUp } from "@/components/motion/CountUp";
import { getMonkeytype } from "@/server/integrations/monkeytype";

import { GlanceCard } from "./GlanceCard";

export const MonkeytypeCard = async () => {
  const [t, locale, data] = await Promise.all([getTranslations("Home"), getLocale(), getMonkeytype()]);
  const numberLocale = locale === "id" ? "id-ID" : "en-US";
  const top = data?.top;

  const stat = (value: string, key: string) => (
    <div className="flex flex-col gap-1">
      <span className="text-[15px] font-semibold text-text lg:text-[18px]">{value}</span>
      <span className="font-mono text-[11px] text-text-3">{key}</span>
    </div>
  );

  return (
    <GlanceCard
      icon={<Keyboard />}
      caption={t("monkeytype", { mode: top?.mode ?? "15s" })}
      className="h-full"
    >
      {top ? (
        <div className="flex items-end gap-2">
          <CountUp
            value={top.wpm}
            className="font-display text-[56px] leading-[0.9] font-semibold tracking-[-2.5px] text-accent lg:text-[88px] lg:tracking-[-4px]"
          />
          <span className="pb-1 font-mono text-[14px] text-text-2 lg:text-[16px]">{t("wpm")}</span>
        </div>
      ) : (
        <div>
          <p className="font-display text-[56px] leading-[0.9] font-semibold tracking-[-2.5px] text-text-3 lg:text-[88px]">—</p>
          <p className="mt-2 text-[13px] text-text-2">{t("monkeytypeEmpty")}</p>
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-end gap-x-6 gap-y-3">
        {top && stat(`${top.acc}%`, t("acc"))}
        {stat((data?.testsCompleted ?? 0).toLocaleString(numberLocale), t("tests"))}
        {top?.rank && stat(`#${top.rank.toLocaleString(numberLocale)}`, t("rank"))}
      </div>
    </GlanceCard>
  );
};
