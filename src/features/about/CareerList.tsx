"use client";

import { Briefcase, Minus, Plus } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { cn } from "@/lib/cn";
import { formatDuration, formatRange } from "@/lib/dates";
import { gsap, useGSAP } from "@/lib/gsap";
import type { Career } from "@/server/queries/about";

type DetailKey = "responsibilities" | "lessons" | "impact";
const DETAILS: DetailKey[] = ["responsibilities", "lessons", "impact"];

const Logo = ({ src, alt }: { src: string | null; alt: string }) => (
  <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-[12px] border border-border bg-surface-2 lg:size-14 lg:rounded-[14px]">
    {src ? <Image src={src} alt={alt} fill sizes="56px" className="bg-white object-contain p-1" /> : <Briefcase className="size-5 text-accent" />}
  </span>
);

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="flex flex-col gap-2.5 lg:gap-3">
    {items.map((item) => (
      <li key={item} className="flex gap-2.5">
        <span aria-hidden className="font-mono text-[13px] text-accent">→</span>
        <span className="text-[14px] leading-[1.55] text-text-2">{item}</span>
      </li>
    ))}
  </ul>
);

const CareerCard = ({ career, locale, defaultOpen }: { career: Career; locale: string; defaultOpen: boolean }) => {
  const t = useTranslations("About");
  const [open, setOpen] = useState(defaultOpen);
  const [tab, setTab] = useState<DetailKey>("responsibilities");
  const body = useRef<HTMLDivElement>(null);
  const details = DETAILS.filter((k) => career[k].length);
  const current = details.includes(tab) ? tab : details[0];

  useGSAP(
    () => {
      if (!body.current) return;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.to(body.current, {
        height: open ? "auto" : 0,
        opacity: open ? 1 : 0,
        duration: reduce ? 0 : 0.6,
        ease: "expo.inOut",
      });
    },
    { dependencies: [open] },
  );

  const tags = [career.workMode, career.employmentType, career.industry].filter(Boolean) as string[];

  return (
    <article
      className={cn(
        "flex flex-col rounded-[20px] border border-border p-[18px] transition-colors duration-500 lg:p-7",
        open && "bg-surface",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-3 text-left lg:gap-5"
      >
        <Logo src={career.logo} alt={career.company} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="font-display text-[18px] font-semibold tracking-[-0.4px] text-text lg:text-[24px] lg:tracking-[-0.5px]">
            {career.position}
          </span>
          <span className="text-[13px] text-text-2 lg:text-[15px]">
            {career.company}
            <span className="max-lg:hidden">  ·  {career.location}</span>
          </span>
        </span>
        <span className="hidden flex-col items-end gap-1.5 lg:flex">
          <span className="font-mono text-[13px] text-text">{formatRange(career.startDate, career.endDate, locale, t("present"))}</span>
          <span className={cn("font-mono text-[12px]", career.endDate ? "text-accent" : "text-text-3")}>
            {career.endDate ? formatDuration(career.startDate, career.endDate, locale) : t("ongoing")}
          </span>
        </span>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-text lg:size-10">
          {open ? <Minus className="size-[18px]" /> : <Plus className="size-[18px]" />}
          <span className="sr-only">{open ? t("collapse") : t("expand")}</span>
        </span>
      </button>

      <p className="mt-4 font-mono text-[11px] text-text-3 lg:hidden">
        {formatRange(career.startDate, career.endDate, locale, t("present"))}  ·  {tags.join(" · ")}
      </p>
      <ul className="mt-6 hidden flex-wrap gap-2 pl-[76px] lg:flex">
        {tags.map((tag) => (
          <li key={tag} className="rounded-full border border-border px-3 py-1.5 font-mono text-[12px] leading-none text-text-2">
            {tag}
          </li>
        ))}
      </ul>

      <div ref={body} className="overflow-hidden" style={defaultOpen ? undefined : { height: 0, opacity: 0 }}>
        {details.length > 0 && (
          <>
            {/* Desktop: three columns. */}
            <div className="mt-6 hidden gap-8 border-t border-border pt-6 pl-[76px] lg:grid lg:grid-cols-3">
              {details.map((k) => (
                <div key={k} className="flex flex-col gap-3">
                  <h4 className="font-mono text-[11px] tracking-[1.2px] text-text-3 uppercase">{t(k)}</h4>
                  <Bullets items={career[k]} />
                </div>
              ))}
            </div>
            {/* Phone: segmented control. */}
            <div className="mt-4 flex flex-col gap-4 lg:hidden">
              <div role="tablist" className="flex overflow-x-auto rounded-full border border-border bg-bg p-[3px] [scrollbar-width:none]">
                {details.map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={current === k}
                    onClick={() => setTab(k)}
                    className={cn(
                      "flex-auto rounded-full px-3 py-2 font-mono text-[11px] whitespace-nowrap",
                      current === k ? "bg-surface-2 font-semibold text-text" : "text-text-3",
                    )}
                  >
                    {t(k)}
                  </button>
                ))}
              </div>
              {current && <Bullets items={career[current]} />}
            </div>
          </>
        )}
      </div>
    </article>
  );
};

export const CareerList = ({ careers, locale }: { careers: Career[]; locale: string }) => (
  <div className="flex flex-col gap-3.5 lg:gap-7">
    {careers.map((c, i) => (
      <CareerCard key={c.id} career={c} locale={locale} defaultOpen={i === 0} />
    ))}
  </div>
);
