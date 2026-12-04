"use client";

import { useRef } from "react";

import { cn } from "@/lib/cn";
import { FULL_MOTION, gsap, MOTION, useGSAP } from "@/lib/gsap";
import type { ContributionDay } from "@/server/integrations/github";

export const LEVEL_CLASS = [
  "bg-surface-2",
  "bg-accent/30",
  "bg-accent/55",
  "bg-accent/80",
  "bg-accent",
] as const;

/** Contribution heatmap: columns are weeks, cells fill in on scroll. */
export const Heatmap = ({
  weeks,
  className,
  cellClassName,
  label,
}: {
  weeks: ContributionDay[][];
  className?: string;
  cellClassName?: string;
  label?: (day: ContributionDay) => string;
}) => {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(FULL_MOTION, () => {
        gsap.from("[data-cell]", {
          scale: 0,
          opacity: 0,
          duration: 0.5,
          ease: "back.out(2)",
          stagger: { each: 0.004, from: "end" },
          scrollTrigger: { trigger: root.current, start: MOTION.start, once: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className={cn("flex gap-[3px] lg:gap-1", className)}>
      {weeks.map((week, w) => (
        <div key={week[0]?.date ?? w} className="flex flex-1 flex-col gap-[3px] lg:gap-1">
          {week.map((day) => (
            <span
              key={day.date}
              data-cell=""
              title={label?.(day)}
              className={cn("aspect-square w-full rounded-[3px] lg:aspect-auto lg:flex-1", LEVEL_CLASS[day.level], cellClassName)}
            />
          ))}
        </div>
      ))}
    </div>
  );
};

export const HeatmapLegend = ({ less, more }: { less: string; more: string }) => (
  <div className="flex items-center gap-1.5 font-mono text-[11px] text-text-3">
    {less}
    {LEVEL_CLASS.map((c) => (
      <span key={c} className={cn("size-[11px] rounded-[2px]", c)} />
    ))}
    {more}
  </div>
);
