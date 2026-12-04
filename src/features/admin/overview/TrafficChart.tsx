"use client";

import { useRef, useState } from "react";

import { cn } from "@/lib/cn";
import { FULL_MOTION, gsap, useGSAP } from "@/lib/gsap";
import type { TrafficDay } from "@/server/integrations/cf-analytics";

/** Page views per day as bars that grow in; hover shows the exact numbers. */
export const TrafficChart = ({ days }: { days: TrafficDay[] }) => {
  const root = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.pageViews));

  useGSAP(
    () => {
      gsap.matchMedia().add(FULL_MOTION, () => {
        gsap.from("[data-bar]", { scaleY: 0, transformOrigin: "50% 100%", duration: 0.8, stagger: 0.03, ease: "expo.out" });
      });
    },
    { scope: root, dependencies: [days.length] },
  );

  const label = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDate();
  const active = hover !== null ? days[hover] : null;

  return (
    <div ref={root} className="flex flex-col gap-3">
      <p className="h-4 font-mono text-[11px] text-text-3">
        {active
          ? `${new Date(`${active.date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })} · ${active.pageViews.toLocaleString()} views · ${active.visits.toLocaleString()} visits`
          : `${days.reduce((n, d) => n + d.pageViews, 0).toLocaleString()} views in ${days.length} days`}
      </p>
      <div className="flex h-[200px] items-end gap-1.5 sm:gap-2.5" onPointerLeave={() => setHover(null)}>
        {days.map((d, i) => (
          <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-2" onPointerEnter={() => setHover(i)}>
            <span
              data-bar=""
              className={cn("w-full rounded-[6px] transition-colors", hover === i ? "bg-accent" : i === days.length - 1 ? "bg-accent/80" : "bg-accent/35")}
              style={{ height: `${Math.max(2, (d.pageViews / max) * 100)}%` }}
            />
            {(days.length <= 14 || i % 3 === 0) && <span className="font-mono text-[10px] text-text-3">{label(d.date)}</span>}
          </div>
        ))}
      </div>
    </div>
  );
};
