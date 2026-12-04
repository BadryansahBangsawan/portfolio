"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { cn } from "@/lib/cn";
import { FULL_MOTION, gsap, MOTION, useGSAP } from "@/lib/gsap";
import type { ContributionDay } from "@/server/integrations/github";

import { HeatmapLegend, LEVEL_CLASS } from "../home/glance/Heatmap";

/** Full-year calendar with month + weekday labels and a hover tooltip. */
export const ContributionCalendar = ({ weeks }: { weeks: ContributionDay[][] }) => {
  const t = useTranslations("Dashboard");
  const tHome = useTranslations("Home");
  const format = useFormatter();
  const [hover, setHover] = useState<ContributionDay | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(FULL_MOTION, () => {
        gsap.from("[data-cell]", {
          scale: 0,
          opacity: 0,
          duration: 0.4,
          ease: "back.out(2)",
          stagger: { each: 0.0015, from: "start", grid: "auto" },
          scrollTrigger: { trigger: root.current, start: MOTION.start, once: true },
        });
      });
    },
    { scope: root },
  );

  // Month labels at the first week that starts in a new month.
  const months = weeks.map((week, i) => {
    const first = week[0] && new Date(`${week[0].date}T00:00:00Z`);
    const prev = weeks[i - 1]?.[0] && new Date(`${weeks[i - 1][0].date}T00:00:00Z`);
    return first && (!prev || first.getUTCMonth() !== prev.getUTCMonth())
      ? format.dateTime(first, { month: "short", timeZone: "UTC" })
      : null;
  });
  const weekday = (d: number) => format.dateTime(new Date(Date.UTC(2024, 0, 7 + d)), { weekday: "short", timeZone: "UTC" });

  return (
    <div ref={root} className="flex flex-col gap-4 lg:gap-7">
      <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:px-0">
        <div className="flex min-w-[760px] flex-col gap-2">
          <div className="flex gap-1 pl-9">
            {months.map((m, i) => (
              <span key={i} className="flex-1 overflow-visible font-mono text-[11px] whitespace-nowrap text-text-3">
                {m ?? ""}
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <div className="flex w-7 flex-col justify-between py-0.5 font-mono text-[10px] text-text-3">
              {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                <span key={d} className="h-[13px] leading-[13px]">{d % 2 === 1 ? weekday(d) : ""}</span>
              ))}
            </div>
            <div className="flex flex-1 gap-1" onPointerLeave={() => setHover(null)}>
              {weeks.map((week, w) => (
                <div key={week[0]?.date ?? w} className="flex flex-1 flex-col gap-1">
                  {week.map((day) => (
                    <span
                      key={day.date}
                      data-cell=""
                      onPointerEnter={() => setHover(day)}
                      className={cn(
                        "aspect-square w-full rounded-[3px] transition-[outline] hover:outline-2 hover:outline-offset-1 hover:outline-text",
                        LEVEL_CLASS[day.level],
                      )}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          aria-live="polite"
          className={cn(
            "rounded-[10px] px-3 py-2 font-mono text-[12px] transition-colors",
            hover ? "bg-text text-bg" : "bg-surface-2 text-text-3",
          )}
        >
          {hover
            ? t("tooltip", {
                count: hover.count,
                date: format.dateTime(new Date(`${hover.date}T00:00:00Z`), { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }),
              })
            : t("hoverHint")}
        </span>
        <HeatmapLegend less={tHome("less")} more={tHome("more")} />
      </div>
    </div>
  );
};
