"use client";

import { useRef } from "react";

import { cn } from "@/lib/cn";
import { FULL_MOTION, gsap, useGSAP } from "@/lib/gsap";

export type JourneyItem = {
  key: string;
  date: string;
  title: string;
  detail: string;
  current?: boolean;
};

/** Horizontal rail on desktop (oldest → newest), vertical newest-first on phones. */
export const JourneyTimeline = ({ items }: { items: JourneyItem[] }) => {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(FULL_MOTION, () => {
        // The rail draws with the scroll; the stops reveal once and stay.
        gsap.from("[data-rail]", {
          scaleX: 0,
          scaleY: 0,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top 85%", end: "bottom 60%", scrub: 0.6 },
        });
        gsap.from("[data-stop]", {
          autoAlpha: 0,
          y: 24,
          stagger: 0.12,
          duration: 0.9,
          scrollTrigger: { trigger: root.current, start: "top 85%", once: true },
        });
      });
    },
    { scope: root },
  );

  const dot = (current?: boolean) => (
    <span
      className={cn(
        "relative z-10 grid size-3.5 shrink-0 place-items-center rounded-full",
        current ? "bg-accent-soft" : "bg-bg",
      )}
    >
      <span className={cn("rounded-full", current ? "size-2 bg-accent shadow-[0_0_12px_var(--accent)]" : "size-[7px] bg-text-3")} />
    </span>
  );

  return (
    <div ref={root} className="mt-5 lg:mt-10">
      {/* Desktop */}
      <div className="relative hidden lg:block">
        <span data-rail="" aria-hidden className="absolute inset-x-0 top-[7px] h-px origin-left bg-border" />
        <ol className="grid auto-cols-fr grid-flow-col gap-6">
          {items.map((item) => (
            <li key={item.key} data-stop="" className="flex flex-col gap-3.5">
              {dot(item.current)}
              <span className={cn("font-mono text-[12px] leading-none", item.current ? "text-accent" : "text-text-3")}>
                {item.date}
              </span>
              <span className="font-display text-[22px] font-semibold tracking-[-0.4px] text-text">{item.title}</span>
              <span className="text-[15px] text-text-2">{item.detail}</span>
            </li>
          ))}
        </ol>
      </div>
      {/* Phone */}
      <ol className="relative lg:hidden">
        <span data-rail="" aria-hidden className="absolute top-2 bottom-2 left-[6px] w-px origin-top bg-border" />
        {[...items].reverse().map((item) => (
          <li key={item.key} data-stop="" className="flex gap-4 pb-6 last:pb-0">
            {dot(item.current)}
            <div className="-mt-0.5 flex flex-col gap-1.5">
              <span className={cn("font-mono text-[11px]", item.current ? "text-accent" : "text-text-3")}>{item.date}</span>
              <span className="font-display text-[18px] font-semibold tracking-[-0.3px] text-text">{item.title}</span>
              <span className="text-[14px] text-text-2">{item.detail}</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
};
