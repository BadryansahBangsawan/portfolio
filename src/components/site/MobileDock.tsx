"use client";

import { FolderKanban, House, Menu, MessagesSquare, Moon, Sparkles, Sun, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { gsap, useGSAP } from "@/lib/gsap";

import { LangToggle } from "./LangToggle";
import { isActive, NAV } from "./nav";
import { useTheme } from "./theme";

/** Mobile bottom dock: Home, Projects, Smart Talk (ember), Chat, Menu. */
export const MobileDock = () => {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;

  const tab = (href: string, label: string, Icon: typeof House) => {
    const active = isActive(pathname, href);
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-[52px] w-[60px] flex-col items-center justify-center gap-[3px] rounded-[26px]",
          active && "bg-surface-2",
        )}
      >
        <Icon className={cn("size-5", active ? "text-text" : "text-text-2")} />
        <span className={cn("text-[10px]", active ? "font-semibold text-text" : "font-medium text-text-3")}>
          {label}
        </span>
      </Link>
    );
  };

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
        <nav
          aria-label="Primary"
          className="flex items-center justify-between rounded-[32px] border border-border bg-dock p-1.5 shadow-[0_12px_32px_#00000059] backdrop-blur-xl"
        >
          {tab("/", t("home"), House)}
          {tab("/projects", t("projects"), FolderKanban)}
          <Link
            href="/smart-talk"
            aria-label={t("smartTalk")}
            className="grid size-[52px] place-items-center rounded-[26px] bg-accent text-on-accent"
          >
            <Sparkles className="size-[22px]" />
          </Link>
          {tab("/chat", t("chatShort"), MessagesSquare)}
          <button
            type="button"
            onClick={() => setMenuPath(pathname)}
            aria-expanded={menuOpen}
            className="flex h-[52px] w-[60px] flex-col items-center justify-center gap-[3px] rounded-[26px]"
          >
            <Menu className="size-5 text-text-2" />
            <span className="text-[10px] font-medium text-text-3">{t("menu")}</span>
          </button>
        </nav>
      </div>
      {menuOpen && <MenuSheet onClose={() => setMenuPath(null)} />}
    </>
  );
};

/** Slides the sheet down and fades the scrim, then unmounts via onDone. */
const animateOut = (root: HTMLElement | null, onDone: () => void) => {
  if (!root) return onDone();
  gsap.to(root.querySelector("[data-sheet]"), { yPercent: 105, duration: 0.35, ease: "power3.in" });
  gsap.to(root.querySelector("[data-scrim]"), { autoAlpha: 0, duration: 0.3, onComplete: onDone });
};

const MenuSheet = ({ onClose }: { onClose: () => void }) => {
  const t = useTranslations("Nav");
  const tShell = useTranslations("Shell");
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const root = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.from("[data-scrim]", { autoAlpha: 0, duration: 0.3, ease: "power2.out" });
      gsap.from(sheet.current, { yPercent: 105, duration: 0.6 });
      gsap.from("[data-menu-row]", { y: 16, autoAlpha: 0, stagger: 0.035, duration: 0.5, delay: 0.12 });
    },
    { scope: root },
  );

  const close = () => animateOut(root.current, onClose);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") animateOut(root.current, onClose);
    };
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = original;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const seg = (on: boolean) =>
    cn(
      "flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 font-mono text-[12px]",
      on ? "bg-surface-2 font-semibold text-text" : "text-text-3",
    );

  return (
    <div ref={root} className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t("menu")}>
      <div data-scrim="" onClick={close} className="absolute inset-0 bg-black/65 backdrop-blur-[6px]" />
      <div
        ref={sheet}
        data-sheet=""
        className="absolute inset-x-2 bottom-2 flex flex-col gap-5 rounded-[28px] border border-border bg-surface px-5 pt-2.5 pb-6 shadow-[0_-12px_40px_#00000066]"
      >
        <div className="flex justify-center">
          <span className="h-[5px] w-10 rounded-[3px] bg-border" />
        </div>
        <div className="flex items-center justify-between">
          <p className="font-display text-[24px] font-semibold tracking-[-0.5px] text-text">{t("menu")}</p>
          <button
            type="button"
            onClick={close}
            aria-label={t("close")}
            className="grid size-9 place-items-center rounded-full bg-surface-2 text-text"
          >
            <X className="size-[18px]" />
          </button>
        </div>
        <ul className="flex flex-col gap-0.5">
          {NAV.map((item, i) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <li key={item.key} data-menu-row="">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-12 items-center gap-3.5 rounded-[14px] px-3",
                    active && "bg-surface-2",
                  )}
                >
                  <Icon className={cn("size-5", active ? "text-accent" : "text-text-2")} />
                  <span className={cn("flex-1 text-[16px] text-text", active ? "font-semibold" : "font-medium")}>
                    {t(item.key)}
                  </span>
                  <span className="font-mono text-[11px] text-text-3">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div data-menu-row="" className="flex gap-2.5 border-t border-border pt-4">
          <LangToggle size="lg" className="flex-1" />
          <div role="group" aria-label={tShell("theme")} className="flex flex-1 rounded-full border border-border bg-bg p-[3px]">
            <button type="button" aria-pressed={theme === "dark"} onClick={() => setTheme("dark")} className={seg(theme === "dark")}>
              <Moon className="size-[15px]" /> {tShell("themeDark")}
            </button>
            <button type="button" aria-pressed={theme === "light"} onClick={() => setTheme("light")} className={seg(theme === "light")}>
              <Sun className="size-[15px]" /> {tShell("themeLight")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
