import { Flame, Keyboard } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import { CountUp } from "@/components/motion/CountUp";
import { MONKEYTYPE_USERNAME, getMonkeytype } from "@/server/integrations/monkeytype";

import { Panel, StatTile } from "./Panel";

const duration = (seconds: number) =>
  [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

export const MonkeytypePanel = async () => {
  const [t, format, locale, data] = await Promise.all([
    getTranslations("Dashboard"),
    getFormatter(),
    getLocale(),
    getMonkeytype(),
  ]);
  const numberLocale = locale === "id" ? "id-ID" : "en-US";

  return (
    <Panel
      icon={<Keyboard />}
      title={t("monkeytypeTitle")}
      sub={t("monkeytypeSub")}
      right={
        <a href={`https://monkeytype.com/profile/${MONKEYTYPE_USERNAME}`} target="_blank" rel="noreferrer" className="hidden font-mono text-[12px] text-text-3 hover:text-text md:block">
          monkeytype.com ↗
        </a>
      }
    >
      {data ? (
        <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
          <div className="flex flex-col gap-5 rounded-[20px] border border-border bg-bg p-5 lg:w-[360px] lg:shrink-0 lg:self-start lg:p-6">
            <div className="flex items-center gap-3.5">
              <span className="grid size-14 place-items-center rounded-full bg-text font-display text-[20px] font-extrabold text-bg">bb.</span>
              <div className="flex flex-col gap-1">
                <span className="font-display text-[22px] font-semibold text-text">{data.name}</span>
                <span className="font-mono text-[12px] text-text-3">
                  {t("joined", { date: format.dateTime(new Date(data.joinedAt), { day: "numeric", month: "short", year: "numeric" }) })}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-[14px] bg-accent-soft p-4">
              <Flame className="size-[22px] text-accent" />
              <div className="flex flex-col gap-0.5">
                <span className="font-display text-[22px] font-semibold text-accent">{t("streak", { count: data.streak })}</span>
                <span className="font-mono text-[11px] text-text-2">{t("currentStreak")}</span>
              </div>
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <StatTile label={t("testsStarted")} value={<CountUp value={data.testsStarted} locale={numberLocale} />} />
              <StatTile label={t("testsCompleted")} value={<CountUp value={data.testsCompleted} locale={numberLocale} />} />
              <StatTile label={t("typingTime")} value={duration(data.timeTypingSeconds)} className="col-span-2 lg:col-span-1" />
            </div>
            <div className="rounded-[16px] border border-border bg-bg px-4 py-2 lg:px-5">
              <p className="border-b border-border py-3 font-mono text-[11px] leading-none tracking-[0.5px] text-text-3 uppercase">{t("leaderboard")}</p>
              {data.bests.length ? (
                data.bests.map((b) => (
                  <div key={b.mode} className="flex items-center gap-3 border-b border-border py-3.5 whitespace-nowrap last:border-0 lg:gap-4">
                    <span className="flex-1 text-[14px] text-text lg:text-[15px]">{t("seconds", { count: parseInt(b.mode) })}</span>
                    <span className="font-display text-[16px] font-semibold text-accent lg:text-[18px]">{b.wpm} wpm</span>
                    <span className="font-mono text-[12px] text-text-2">{b.acc}% acc</span>
                    <span className="w-12 text-right font-mono lg:w-14 text-[12px] text-text-3">{b.rank ? `#${b.rank.toLocaleString(numberLocale)}` : "—"}</span>
                  </div>
                ))
              ) : (
                <p className="py-4 text-[14px] text-text-2">{t("noBests")}</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <p className="text-[14px] text-text-2">{t("unavailable")}</p>
      )}
    </Panel>
  );
};
