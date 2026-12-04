"use client";

import { Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";

import { cn } from "@/lib/cn";
import { FULL_MOTION, gsap, useGSAP } from "@/lib/gsap";

import { GlanceCard } from "./GlanceCard";

/** Three rows of tool chips drifting in alternating directions. */
export const StackCard = ({ tools, highlighted }: { tools: string[]; highlighted: number }) => {
  const t = useTranslations("Home");
  const root = useRef<HTMLDivElement>(null);
  const third = Math.ceil(tools.length / 3);
  const rows = [tools.slice(0, third), tools.slice(third, third * 2), tools.slice(third * 2)];
  const hot = new Set(tools.slice(0, highlighted));

  useGSAP(
    () => {
      gsap.matchMedia().add(FULL_MOTION, () => {
        gsap.utils.toArray<HTMLElement>("[data-marquee]").forEach((row, i) => {
          const tween = gsap.fromTo(
            row,
            { xPercent: i % 2 ? -50 : 0 },
            { xPercent: i % 2 ? 0 : -50, duration: 38 + i * 6, ease: "none", repeat: -1 },
          );
          row.addEventListener("pointerenter", () => gsap.to(tween, { timeScale: 0.2, duration: 0.6 }));
          row.addEventListener("pointerleave", () => gsap.to(tween, { timeScale: 1, duration: 0.6 }));
        });
      });
    },
    { scope: root },
  );

  const chip = (tool: string) => (
    <span
      key={tool}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1.5 font-mono text-[12px] leading-none whitespace-nowrap",
        hot.has(tool) ? "border-accent bg-accent-soft text-text" : "border-border text-text-2",
      )}
    >
      {tool}
    </span>
  );

  return (
    <GlanceCard icon={<Layers />} caption={t("stack", { count: tools.length })} className="lg:h-full">
      <p className="hidden font-display text-[26px] font-semibold tracking-[-0.6px] text-text lg:block">
        {t("stackHeadline")}
      </p>
      <div
        ref={root}
        className="flex flex-col gap-2 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)] lg:flex-1 lg:justify-end lg:gap-2.5"
      >
        {rows.map((row, i) => (
          <div key={i} className={cn("flex", i === 2 && "max-lg:hidden")}>
            {/* Two copies so the -50% loop is seamless. */}
            <div data-marquee="" className="flex shrink-0 gap-2.5 pr-2.5">
              {row.map(chip)}
              {row.map((tool) => (
                <span key={`${tool}-dup`} aria-hidden className="contents">
                  {chip(tool)}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </GlanceCard>
  );
};
