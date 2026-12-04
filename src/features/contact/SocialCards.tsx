import { ArrowUpRight, Mail } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { GithubIcon, InstagramIcon, LinkedinIcon } from "@/components/ui/BrandIcons";
import { cn } from "@/lib/cn";
import type { SocialLink } from "@/server/queries/social";

const ICONS = { email: Mail, instagram: InstagramIcon, linkedin: LinkedinIcon, github: GithubIcon } as const;
type Known = keyof typeof ICONS;

/** 2×2 social cards; the first (email) gets the ember treatment. */
export const SocialCards = async ({ links }: { links: SocialLink[] }) => {
  const t = await getTranslations("Contact");
  const known = links.filter((l): l is SocialLink & { name: Known } => l.name in ICONS);

  return (
    <div className="grid gap-2.5 lg:grid-cols-2 lg:gap-4">
      {known.map((link, i) => {
        const Icon = ICONS[link.name];
        const hot = i === 0;
        return (
          <a
            key={link.name}
            href={link.href}
            target={link.href.startsWith("mailto:") ? undefined : "_blank"}
            rel="noreferrer"
            className={cn(
              "group flex items-center gap-3.5 rounded-[18px] border p-3.5 transition-[transform,background-color,border-color] duration-500 lg:flex-col lg:items-stretch lg:gap-7 lg:rounded-[22px] lg:p-6 lg:hover:-translate-y-1",
              hot ? "border-accent bg-surface-2" : "border-border bg-surface hover:border-text-3",
            )}
          >
            <div className="contents lg:flex lg:items-center lg:justify-between">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-[12px] lg:size-12 lg:rounded-[14px]", hot ? "bg-accent text-on-accent" : "bg-surface-2 text-text")}>
                <Icon className="size-5 lg:size-[22px]" />
              </span>
              <ArrowUpRight
                className={cn(
                  "size-[18px] transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 max-lg:order-last lg:size-5",
                  hot ? "text-accent" : "text-text-3 group-hover:text-text",
                )}
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-[3px] lg:gap-2">
              <span className="font-display text-[17px] font-semibold tracking-[-0.3px] text-text lg:text-[22px] lg:tracking-[-0.4px]">{t(`cards.${link.name}.title`)}</span>
              <span className="hidden text-[14px] leading-[1.5] text-text-2 lg:block">{t(`cards.${link.name}.desc`)}</span>
              <span className={cn("truncate font-mono text-[11px] lg:text-[12px]", hot ? "text-accent" : "text-text-3")}>{link.handle}</span>
            </div>
          </a>
        );
      })}
    </div>
  );
};
