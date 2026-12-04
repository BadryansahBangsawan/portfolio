"use client";

import { SunMoon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { FULL_MOTION, gsap, useGSAP } from "@/lib/gsap";

import { isActive, NAV } from "./nav";
import { useTheme } from "./theme";

const BASE = 48;
const MAX = 60;
const RANGE = 140;

/**
 * macOS-style dock (desktop). Items grow from 48px to 60px as the pointer
 * approaches, with a tooltip on the hovered item and an ember dot under the
 * current page.
 */
export const FloatingDock = () => {
  const tNav = useTranslations("Nav");
  const tShell = useTranslations("Shell");
  const pathname = usePathname();
  const { toggle } = useTheme();
  const dock = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  useGSAP(
    () => {
      gsap.from(dock.current, { y: 120, autoAlpha: 0, duration: 1.1, delay: 0.6 });
    },
    { scope: dock },
  );

  const magnify = (nav: HTMLElement, x: number | null) => {
    if (!matchMedia(FULL_MOTION).matches) return;
    nav.querySelectorAll<HTMLElement>("[data-dock-icon]").forEach((el) => {
      const rect = el.getBoundingClientRect();
      const distance = x === null ? RANGE : Math.abs(x - (rect.left + rect.width / 2));
      const size = BASE + (MAX - BASE) * Math.max(0, 1 - distance / RANGE) ** 1.5;
      gsap.to(el, { width: size, height: size, duration: 0.3, ease: "power3.out", overwrite: true });
    });
  };

  const itemClass =
    "grid size-12 place-items-center rounded-[14px] transition-colors [&_svg]:size-[46%]";

  return (
    <nav
      ref={dock}
      aria-label="Primary"
      onPointerMove={(e) => magnify(e.currentTarget, e.clientX)}
      onPointerLeave={(e) => {
        magnify(e.currentTarget, null);
        setHovered(null);
      }}
      className="fixed bottom-6 left-1/2 z-40 hidden -translate-x-1/2 items-end gap-1.5 rounded-[22px] border border-border bg-dock p-2 pb-1.5 shadow-[0_16px_40px_#00000059] backdrop-blur-xl lg:flex"
    >
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <div key={item.key} className="relative flex flex-col items-center gap-1.5">
            {hovered === item.key && (
              <span className="pointer-events-none absolute -top-9 rounded-[8px] bg-text px-2.5 py-[5px] text-[12px] font-semibold whitespace-nowrap text-bg">
                {tNav(item.key)}
              </span>
            )}
            <Link
              href={item.href}
              aria-label={tNav(item.key)}
              aria-current={active ? "page" : undefined}
              data-dock-icon=""
              onPointerEnter={() => setHovered(item.key)}
              onFocus={() => setHovered(item.key)}
              onBlur={() => setHovered(null)}
              className={cn(
                itemClass,
                active ? "bg-surface-2 text-text" : "text-text-2 hover:bg-surface-2/60",
              )}
            >
              <Icon strokeWidth={1.75} />
            </Link>
            <span
              aria-hidden
              className={cn("size-1 rounded-full", active ? "bg-accent" : "bg-transparent")}
            />
          </div>
        );
      })}
      <span aria-hidden className="mx-1 mb-[21px] h-7 w-px self-end bg-border" />
      <div className="relative flex flex-col items-center gap-1.5">
        {hovered === "theme" && (
          <span className="pointer-events-none absolute -top-9 rounded-[8px] bg-text px-2.5 py-[5px] text-[12px] font-semibold whitespace-nowrap text-bg">
            {tShell("theme")}
          </span>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={tShell("toggleTheme")}
          data-dock-icon=""
          onPointerEnter={() => setHovered("theme")}
          onFocus={() => setHovered("theme")}
          onBlur={() => setHovered(null)}
          className={cn(itemClass, "text-text-2 hover:bg-surface-2/60")}
        >
          <SunMoon strokeWidth={1.75} />
        </button>
        <span aria-hidden className="size-1" />
      </div>
    </nav>
  );
};
