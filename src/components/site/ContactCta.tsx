import { getLocale, getTranslations } from "next-intl/server";

import { SplitReveal } from "@/components/motion/SplitReveal";
import { GithubIcon, InstagramIcon, LinkedinIcon } from "@/components/ui/BrandIcons";
import { cn } from "@/lib/cn";
import { getSocialLinks } from "@/server/queries/social";
import { getSetting } from "@/server/settings";

import { CopyEmailButton } from "./CopyEmailButton";
import { FooterRow, MobileFooter } from "./Footer";

const ICONS = { instagram: InstagramIcon, linkedin: LinkedinIcon, github: GithubIcon } as const;
const LABELS = { instagram: "Instagram", linkedin: "LinkedIn", github: "GitHub" } as const;

/**
 * "Contact CTA": big headline card with email copy + socials; carries the
 * footer. Pages whose phone design ends without the card pass mobile={false}.
 */
export const ContactCta = async ({ mobile = true }: { mobile?: boolean }) => {
  const [t, profile, social] = await Promise.all([
    getTranslations("Home"),
    getSetting("profile"),
    getSocialLinks(),
    getLocale(),
  ]);
  const socials = social.filter((s): s is typeof s & { name: keyof typeof ICONS } => s.name in ICONS);

  return (
    <section className="px-5 pt-6 pb-36 lg:px-12 lg:pb-40">
      <div
        className={cn(
          "relative isolate overflow-hidden rounded-[28px] border border-border bg-surface px-6 py-9 lg:px-16 lg:py-[72px]",
          !mobile && "max-lg:hidden",
        )}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -z-10 h-[300px] w-[360px] rounded-full bg-accent opacity-[0.18] blur-[100px] max-lg:top-[180px] max-lg:left-[120px] lg:top-[120px] lg:left-[780px] lg:h-[520px] lg:w-[700px] lg:blur-[160px]"
        />
        <SplitReveal
          as="h2"
          className="font-display text-[40px] leading-none font-bold tracking-[-1.6px] text-text lg:text-[96px] lg:leading-[0.98] lg:tracking-[-4px]"
        >
          {t("ctaL1")}
          <br />
          <span className="font-serif font-normal tracking-[-0.8px] italic lg:tracking-[-2px]">
            {t("ctaL2")}
          </span>
        </SplitReveal>

        <div className="mt-6 flex flex-col gap-6 lg:mt-9 lg:flex-row lg:items-center lg:gap-3">
          <CopyEmailButton email={profile.email} copyLabel={t("copyEmail")} copiedLabel={t("copied")} />
          <div className="grid grid-cols-3 gap-2 lg:flex lg:gap-3">
            {socials.map((s) => {
              const Icon = ICONS[s.name];
              return (
                <a
                  key={s.name}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={LABELS[s.name]}
                  className="flex h-12 items-center justify-center gap-2.5 rounded-full border border-border bg-surface text-[15px] font-semibold text-text transition-colors hover:bg-surface-2 lg:h-auto lg:px-[22px] lg:py-[14px]"
                >
                  <Icon className="size-[18px] text-text-2" />
                  <span className="max-lg:hidden">{LABELS[s.name]}</span>
                </a>
              );
            })}
          </div>
        </div>

        <FooterRow className="mt-9 max-lg:hidden" />
      </div>
      <MobileFooter className={cn("lg:hidden", mobile && "mt-14")} />
    </section>
  );
};
