"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/cn";

import { useTheme } from "./theme";

export const ThemeToggle = ({ className }: { className?: string }) => {
  const t = useTranslations("Shell");
  const { theme, toggle } = useTheme();
  const Icon = theme === "dark" ? Moon : Sun;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t("toggleTheme")}
      className={cn(
        "grid size-10 place-items-center rounded-full border border-border bg-surface text-text transition-colors hover:bg-surface-2",
        className,
      )}
    >
      <Icon className="size-[18px]" />
    </button>
  );
};
