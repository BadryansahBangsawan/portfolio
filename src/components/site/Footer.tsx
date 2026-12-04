"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

const linkClass = "font-mono text-[12px] text-text-2 transition-colors hover:text-text";

const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

/** Copyright + Privacy / Terms / Back to top, as one bordered row. */
export const FooterRow = ({ className }: { className?: string }) => {
  const t = useTranslations("Footer");
  return (
    <div
      className={cn(
        "flex flex-col gap-4 border-t border-border pt-7 md:flex-row md:items-center md:justify-between",
        className,
      )}
    >
      <p className="font-mono text-[12px] text-text-3">
        {t("copyright", { year: new Date().getFullYear() })}
      </p>
      <nav className="flex gap-6">
        <Link href="/legal/privacy" className={linkClass}>
          {t("privacy")}
        </Link>
        <Link href="/legal/terms" className={linkClass}>
          {t("terms")}
        </Link>
        <button type="button" onClick={scrollTop} className={linkClass}>
          {t("backToTop")}
        </button>
      </nav>
    </div>
  );
};

/** Compact centred footer used under the mobile Contact CTA. */
export const MobileFooter = ({ className }: { className?: string }) => {
  const t = useTranslations("Footer");
  return (
    <div className={cn("flex flex-col items-center gap-2.5 text-center", className)}>
      <p className="font-mono text-[12px] text-text-2">
        <Link href="/legal/privacy">{t("privacy")}</Link>
        <span className="text-text-3">  ·  </span>
        <Link href="/legal/terms">{t("terms")}</Link>
        <span className="text-text-3">  ·  </span>
        <button type="button" onClick={scrollTop}>
          {t("backToTop")}
        </button>
      </p>
      <p className="font-mono text-[11px] text-text-3">© {new Date().getFullYear()} Badryansah Bangsawan</p>
    </div>
  );
};

/** "Page Footer" for pages without the Contact CTA card. */
export const Footer = () => (
  <footer className="px-5 pt-16 pb-36 lg:px-12 lg:pt-24 lg:pb-40">
    <FooterRow className="max-lg:hidden" />
    <MobileFooter className="lg:hidden" />
  </footer>
);
