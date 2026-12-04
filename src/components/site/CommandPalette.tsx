"use client";

import {
  ArrowUpRight,
  CornerDownLeft,
  Languages,
  Mail,
  Moon,
  Search,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { GithubIcon, InstagramIcon, LinkedinIcon } from "@/components/ui/BrandIcons";
import { usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { gsap, useGSAP } from "@/lib/gsap";

import { NAV } from "./nav";
import { switchLocale } from "./switchLocale";
import { useTheme } from "./theme";

const OPEN_EVENT = "palette:open";

/** Opens the palette from anywhere (search buttons in the top bars). */
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

export type PaletteLink = { label: string; hint: string; href: string; icon: string };

type IconComponent = LucideIcon | typeof GithubIcon;

const SOCIAL_ICONS: Record<string, IconComponent> = {
  email: Mail,
  instagram: InstagramIcon,
  linkedin: LinkedinIcon,
  github: GithubIcon,
};

type Item = {
  id: string;
  group: "pages" | "actions" | "elsewhere";
  label: string;
  hint?: string;
  icon: IconComponent;
  run: () => void;
};

export const CommandPalette = ({ links }: { links: PaletteLink[] }) => {
  const t = useTranslations("Palette");
  const tNav = useTranslations("Nav");
  const tShell = useTranslations("Shell");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggle } = useTheme();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setIndex(0);
  }, []);

  // Give focus back to whatever opened the palette.
  useEffect(() => {
    if (!open) returnFocus.current?.focus();
  }, [open]);

  useEffect(() => {
    const show = () => {
      returnFocus.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) close();
        else show();
      }
    };
    window.addEventListener(OPEN_EVENT, show);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN_EVENT, show);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const items = useMemo<Item[]>(() => {
    const go = (href: string) => () => {
      close();
      router.push(href);
    };
    return [
      ...NAV.map((n) => ({
        id: `page:${n.key}`,
        group: "pages" as const,
        label: tNav(n.key),
        hint: n.href,
        icon: n.icon,
        run: go(n.href),
      })),
      {
        id: "action:theme",
        group: "actions",
        label: t("switchTheme", {
          theme: theme === "dark" ? tShell("themeLight") : tShell("themeDark"),
        }),
        icon: theme === "dark" ? Sun : Moon,
        run: () => {
          close();
          toggle();
        },
      },
      {
        id: "action:lang",
        group: "actions",
        label: t("switchLanguage"),
        hint: locale === "en" ? "ID" : "EN",
        icon: Languages,
        run: () => {
          close();
          switchLocale(pathname, locale === "en" ? "id" : "en");
        },
      },
      ...links.map((l) => ({
        id: `link:${l.icon}`,
        group: "elsewhere" as const,
        label: l.label,
        hint: l.hint,
        icon: SOCIAL_ICONS[l.icon] ?? ArrowUpRight,
        run: () => {
          close();
          window.open(l.href, l.href.startsWith("mailto:") ? "_self" : "_blank", "noopener");
        },
      })),
    ];
  }, [close, links, locale, pathname, router, t, tNav, tShell, theme, toggle]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => `${i.label} ${i.hint ?? ""}`.toLowerCase().includes(q));
  }, [items, query]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  useEffect(() => {
    list.current
      ?.querySelector(`[data-index="${index}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [index]);

  useGSAP(
    () => {
      if (!open || !panel.current) return;
      gsap.fromTo(
        panel.current,
        // opacity, not autoAlpha: visibility:hidden would block input focus.
        { opacity: 0, y: -12, scale: 0.98 },
        { opacity: 1, y: 0, scale: 1, duration: 0.4 },
      );
    },
    { dependencies: [open] },
  );

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => (i + 1) % Math.max(filtered.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => (i - 1 + filtered.length) % Math.max(filtered.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      filtered[index]?.run();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  const groups = (["pages", "actions", "elsewhere"] as const)
    .map((g) => ({ g, rows: filtered.filter((i) => i.group === g) }))
    .filter((x) => x.rows.length);

  let running = -1;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 px-4 pt-[12vh] backdrop-blur-[6px]"
      onPointerDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={tShell("search")}
        onKeyDown={onKeyDown}
        className="w-full max-w-[600px] overflow-hidden rounded-[20px] border border-border bg-surface shadow-[0_24px_64px_#00000080]"
      >
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search className="size-[18px] text-text-3" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            placeholder={t("placeholder")}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={filtered[index] ? `palette-${filtered[index].id}` : undefined}
            className="h-14 flex-1 bg-transparent text-[15px] text-text outline-none placeholder:text-text-3"
          />
          <kbd className="rounded-[6px] bg-surface-2 px-[7px] py-[3px] font-mono text-[11px] text-text-2">
            esc
          </kbd>
        </div>

        <ul ref={list} id="palette-list" role="listbox" className="max-h-[52vh] overflow-y-auto p-2">
          {groups.length === 0 && (
            <li className="px-3 py-10 text-center font-mono text-[12px] text-text-3">
              {t("empty", { query })}
            </li>
          )}
          {groups.map(({ g, rows }) => (
            <li key={g} role="presentation">
              <p className="px-3 pt-3 pb-1.5 font-mono text-[10px] uppercase tracking-[1.5px] text-text-3">
                {t(g)}
              </p>
              <ul role="presentation">
                {rows.map((item) => {
                  running += 1;
                  const i = running;
                  const Icon = item.icon;
                  const active = i === index;
                  return (
                    <li
                      key={item.id}
                      id={`palette-${item.id}`}
                      role="option"
                      aria-selected={active}
                      data-index={i}
                      onPointerMove={() => setIndex(i)}
                      onClick={item.run}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-[12px] px-3 py-2.5",
                        active ? "bg-surface-2" : "",
                      )}
                    >
                      <Icon className={cn("size-[18px]", active ? "text-accent" : "text-text-2")} />
                      <span className="flex-1 text-[14px] text-text">{item.label}</span>
                      {item.hint && (
                        <span className="font-mono text-[11px] text-text-3">{item.hint}</span>
                      )}
                      {active && <CornerDownLeft className="size-3.5 text-text-3" />}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
        <p className="border-t border-border px-4 py-2.5 font-mono text-[10px] text-text-3">
          {t("hint")}
        </p>
      </div>
    </div>,
    document.body,
  );
};
