import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";

import { MotionScript } from "@/components/motion/MotionScript";
import { ThemeScript } from "@/components/site/theme-script";
import { routing } from "@/i18n/routing";
import { mediaUrl } from "@/lib/media";
import { getSetting } from "@/server/settings";
import { fontVariables } from "@/styles/fonts";
import "@/styles/globals.css";

export const generateMetadata = async ({ params }: LayoutProps<"/[locale]">): Promise<Metadata> => {
  const { locale } = await params;
  const seo = await getSetting("seo");
  const image = seo.ogImage
    ? seo.ogImage.startsWith("http")
      ? seo.ogImage
      : mediaUrl(seo.ogImage)!
    : "/brand/lockup-dark@2x.png";
  return {
    metadataBase: new URL(getCloudflareContext().env.SITE_URL),
    title: { default: seo.title, template: "%s · Badryansah Bangsawan" },
    description: seo.description,
    keywords: seo.keywords,
    authors: [{ name: "Badryansah Bangsawan", url: "https://badryansahbangsawan.my.id" }],
    creator: "Badryansah Bangsawan",
    alternates: { languages: { en: "/en", id: "/id" } },
    openGraph: {
      type: "website",
      siteName: "Badryansah Bangsawan",
      locale: locale === "id" ? "id_ID" : "en_US",
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", images: [image] },
  };
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0A0A0B" },
    { media: "(prefers-color-scheme: light)", color: "#F5F4F0" },
  ],
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html
      lang={locale}
      data-theme="dark"
      className={fontVariables}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
        <MotionScript />
        {getCloudflareContext().env.CF_BEACON_TOKEN && (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: getCloudflareContext().env.CF_BEACON_TOKEN })}
          />
        )}
      </head>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
