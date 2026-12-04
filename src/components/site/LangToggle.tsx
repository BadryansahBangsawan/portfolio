"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/cn";

import { switchLocale } from "./switchLocale";

/** Segmented EN / ID switch that keeps the current page. */
export const LangToggle = ({
  className,
  size = "sm",
}: {
  className?: string;
  size?: "sm" | "lg";
}) => {
  const t = useTranslations("Shell");
  const locale = useLocale();
  const pathname = usePathname();

  return (
    <div
      role="group"
      aria-label={t("language")}
      className={cn(
        "flex rounded-full border border-border p-[3px]",
        size === "sm" ? "bg-surface" : "bg-bg",
        className,
      )}
    >
      {routing.locales.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={l === locale}
          onClick={() => l !== locale && switchLocale(pathname, l)}
          className={cn(
            "rounded-full font-mono text-[12px] uppercase transition-colors",
            size === "sm" ? "px-[11px] py-1.5" : "flex-1 py-2.5",
            l === locale
              ? "bg-surface-2 font-semibold text-text"
              : "text-text-3 hover:text-text-2",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
};
