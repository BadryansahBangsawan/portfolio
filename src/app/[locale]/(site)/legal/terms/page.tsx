import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { LEGAL } from "@/features/legal/content";
import { LegalPage } from "@/features/legal/LegalPage";

export const generateMetadata = async ({ params }: PageProps<"/[locale]/legal/terms">): Promise<Metadata> => {
  const { locale } = await params;
  const doc = LEGAL.terms[locale === "id" ? "id" : "en"];
  return { title: doc.title, description: doc.intro };
};

export default async function Page({ params }: PageProps<"/[locale]/legal/terms">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalPage doc="terms" locale={locale} />;
}
