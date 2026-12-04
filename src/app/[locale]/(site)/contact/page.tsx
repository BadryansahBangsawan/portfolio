import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Reveal } from "@/components/motion/Reveal";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { Footer } from "@/components/site/Footer";
import { ContactForm } from "@/features/contact/ContactForm";
import { SocialCards } from "@/features/contact/SocialCards";
import { getSocialLinks } from "@/server/queries/social";
import { getSetting } from "@/server/settings";

export const generateMetadata = async ({ params }: PageProps<"/[locale]/contact">): Promise<Metadata> => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Contact" });
  return { title: t("metaTitle"), description: t("metaDescription") };
};

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, profile, links] = await Promise.all([getTranslations("Contact"), getSetting("profile"), getSocialLinks()]);
  const { env } = getCloudflareContext();

  return (
    <>
      <header className="flex flex-col gap-4 px-5 pt-8 pb-8 lg:flex-row lg:items-end lg:justify-between lg:px-12 lg:pt-[72px] lg:pb-14">
        <SplitReveal
          as="h1"
          by="chars"
          immediate
          className="font-display text-[88px] leading-[0.9] font-bold tracking-[-4.4px] text-text lg:text-[200px] lg:tracking-[-10px]"
        >
          {t("title")}
        </SplitReveal>
        <Reveal immediate delay={0.5} className="flex flex-col gap-3 lg:w-[380px] lg:pb-4">
          <p className="font-serif text-[30px] tracking-[-0.6px] text-text italic lg:text-[40px] lg:tracking-[-0.8px]">{t("lead")}</p>
          <p className="hidden font-mono text-[12px] text-text-3 lg:block">{t("where", { location: profile.location, tz: `${profile.timezoneLabel} (UTC+9)` })}</p>
        </Reveal>
      </header>

      <div className="flex flex-col gap-10 border-t border-border px-5 pt-8 lg:flex-row lg:gap-12 lg:px-12 lg:pt-12">
        <section className="flex min-w-0 flex-1 flex-col gap-2.5 lg:gap-5">
          <h2 className="font-mono text-[11px] tracking-[1px] text-text-3 uppercase lg:hidden">{t("socialHeading")}</h2>
          <SplitReveal as="h2" className="hidden font-display text-[26px] font-semibold tracking-[-0.6px] text-text lg:block">
            {t("socialHeading")}
          </SplitReveal>
          <Reveal stagger>
            <SocialCards links={links} />
          </Reveal>
        </section>
        <Reveal delay={0.15}>
          {/* No secret → the server skips the check, so don't show the widget either. */}
          <ContactForm siteKey={env.TURNSTILE_SECRET_KEY ? env.TURNSTILE_SITE_KEY : null} />
        </Reveal>
      </div>
      <Footer />
    </>
  );
}
