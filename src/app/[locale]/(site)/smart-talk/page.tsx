import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Footer } from "@/components/site/Footer";
import { SmartTalk } from "@/features/smart-talk/SmartTalk";
import { getSetting } from "@/server/settings";

export const generateMetadata = async ({ params }: PageProps<"/[locale]/smart-talk">): Promise<Metadata> => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SmartTalk" });
  return { title: t("metaTitle"), description: t("metaDescription") };
};

export default async function SmartTalkPage({ params, searchParams }: PageProps<"/[locale]/smart-talk">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { q } = await searchParams;
  const settings = await getSetting("smartTalk");

  return (
    <>
      <SmartTalk
        suggestions={settings.suggestions[locale === "id" ? "id" : "en"]}
        initialQuestion={typeof q === "string" ? q.slice(0, 500) : undefined}
      />
      <Footer />
    </>
  );
}
