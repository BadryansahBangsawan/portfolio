import { getTranslations } from "next-intl/server";

import BrandMark from "@/components/brand/BrandMark";
import { SplitReveal } from "@/components/motion/SplitReveal";

import { Glow } from "./Glow";

/** Full-screen "back soon" page shown to visitors while maintenance is on. */
export const Maintenance = async ({ message, email }: { message: string; email: string }) => {
  const t = await getTranslations("Maintenance");
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden px-5">
      <Glow />
      <div className="flex max-w-[640px] flex-col items-center gap-6 text-center">
        <BrandMark size={56} className="text-text" />
        <SplitReveal as="h1" by="chars" immediate className="font-display text-[64px] leading-none font-bold tracking-[-3px] text-text lg:text-[112px] lg:tracking-[-5px]">
          {t("title")}
        </SplitReveal>
        <p className="font-serif text-[24px] text-text-2 italic lg:text-[30px]">{message}</p>
        <a href={`mailto:${email}`} className="font-mono text-[13px] text-accent">
          {t("sub", { email })}
        </a>
      </div>
    </main>
  );
};
