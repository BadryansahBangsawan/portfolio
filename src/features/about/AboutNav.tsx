"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";
import { ScrollTrigger, useGSAP } from "@/lib/gsap";

export type AboutSection = { id: string; label: string };

const scrollToSection = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 96, behavior: reduce ? "auto" : "smooth" });
};

/** Sticky numbered nav (desktop) / pill tabs (phone) with scroll-spy. */
export const AboutNav = ({ sections }: { sections: AboutSection[] }) => {
  const [active, setActive] = useState(sections[0]?.id);

  useGSAP(() => {
    sections.forEach((s) => {
      ScrollTrigger.create({
        trigger: `#${s.id}`,
        start: "top 45%",
        end: "bottom 45%",
        onEnter: () => setActive(s.id),
        onEnterBack: () => setActive(s.id),
      });
    });
  }, [sections]);

  // Keep the active phone tab in view.
  useEffect(() => {
    document.querySelector(`[data-tab="${active}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  return (
    <>
      <nav aria-label="About sections" className="sticky top-28 hidden w-[260px] shrink-0 flex-col gap-1 self-start lg:flex">
        {sections.map((s, i) => {
          const on = s.id === active;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              aria-current={on ? "true" : undefined}
              onClick={(e) => {
                e.preventDefault();
                scrollToSection(s.id);
              }}
              className="group flex items-center gap-3.5 py-3"
            >
              <span
                aria-hidden
                className={cn("h-0.5 transition-all duration-500", on ? "w-7 bg-accent" : "w-3 bg-border group-hover:w-5")}
              />
              <span className={cn("font-mono text-[12px]", on ? "text-accent" : "text-text-3")}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className={cn("text-[16px] transition-colors", on ? "font-semibold text-text" : "text-text-3 group-hover:text-text-2")}>
                {s.label}
              </span>
            </a>
          );
        })}
      </nav>
      <nav
        aria-label="About sections"
        className="sticky top-14 z-20 -mx-5 flex gap-1.5 overflow-x-auto bg-bg/85 px-5 py-2.5 backdrop-blur-md [scrollbar-width:none] lg:hidden"
      >
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            data-tab={s.id}
            onClick={() => scrollToSection(s.id)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 font-mono text-[12px] leading-none transition-colors",
              s.id === active ? "border-text bg-text text-bg" : "border-border text-text-2",
            )}
          >
            {s.label}
          </button>
        ))}
      </nav>
    </>
  );
};

