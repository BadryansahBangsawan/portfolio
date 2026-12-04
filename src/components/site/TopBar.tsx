"use client";

import { Moon, Search, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

import BrandMark from "@/components/brand/BrandMark";
import { Link } from "@/i18n/navigation";

import { openCommandPalette } from "./CommandPalette";
import { LangToggle } from "./LangToggle";
import { StatusPill, type StatusInfo } from "./StatusPill";
import { useTheme } from "./theme";
import { ThemeToggle } from "./ThemeToggle";

/** Desktop "Top Bar": brand + domain, live status, ⌘K search, EN/ID, theme. */
export const TopBar = ({ status }: { status: StatusInfo }) => {
  const t = useTranslations("Shell");

  return (
    <header className="relative z-30 hidden items-center justify-between px-12 py-6 lg:flex">
      <Link href="/" className="flex items-center gap-3" aria-label="Badryansah Bangsawan — home">
        <BrandMark size={36} className="text-text" />
        <span className="font-mono text-[13px] text-text-2">badryansahbangsawan.my.id</span>
      </Link>

      <div className="absolute left-1/2 hidden -translate-x-1/2 xl:block">
        <StatusPill status={status} />
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={openCommandPalette}
          className="flex w-[260px] items-center gap-2.5 rounded-full border border-border bg-surface py-[9px] pr-2.5 pl-3.5 text-left transition-colors hover:bg-surface-2"
        >
          <Search className="size-4 text-text-3" />
          <span className="flex-1 text-[14px] text-text-3">{t("search")}</span>
          <kbd className="rounded-[6px] bg-surface-2 px-[7px] py-[3px] font-mono text-[11px] text-text-2">
            ⌘K
          </kbd>
        </button>
        <LangToggle />
        <ThemeToggle />
      </div>
    </header>
  );
};

/** Mobile "Top Bar": logo, the status island centred, search and theme buttons. */
export const MobileTopBar = ({ status }: { status: StatusInfo }) => {
  const t = useTranslations("Shell");
  const { theme, toggle } = useTheme();
  const ThemeIcon = theme === "dark" ? Moon : Sun;
  const round =
    "grid size-10 place-items-center rounded-full border border-border bg-surface text-text";

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between bg-bg/80 px-5 py-2 backdrop-blur-md lg:hidden">
      <Link href="/" aria-label="Badryansah Bangsawan — home">
        <BrandMark size={36} className="text-text" />
      </Link>
      <div className="absolute top-2 left-1/2 -translate-x-1/2">
        <StatusPill status={status} />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={openCommandPalette} aria-label={t("searchShort")} className={round}>
          <Search className="size-[18px]" />
        </button>
        <button type="button" onClick={toggle} aria-label={t("toggleTheme")} className={round}>
          <ThemeIcon className="size-[18px]" />
        </button>
      </div>
    </header>
  );
};
