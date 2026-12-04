import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Reveal } from "@/components/motion/Reveal";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { Footer } from "@/components/site/Footer";
import { ChatRoom } from "@/features/chat/ChatRoom";
import { getSessionUser } from "@/server/auth/session";
import { listMessages } from "@/server/chat";

export const generateMetadata = async ({ params }: PageProps<"/[locale]/chat">): Promise<Metadata> => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Chat" });
  return { title: t("metaTitle"), description: t("metaDescription") };
};

export default async function ChatPage({ params }: PageProps<"/[locale]/chat">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, user] = await Promise.all([getTranslations("Chat"), getSessionUser()]);
  const initial = await listMessages(user?.email);

  return (
    <>
      {/* Phones get a full-screen room (as designed); the page header is desktop only. */}
      <header className="hidden items-end justify-between gap-6 px-12 pt-16 pb-10 lg:flex">
        <SplitReveal
          as="h1"
          immediate
          className="font-display text-[96px] leading-[0.95] font-bold tracking-[-4px] text-text"
        >
          {t("titleL1")} <span className="font-serif font-normal tracking-[-2px] italic">{t("titleL2")}</span>
        </SplitReveal>
        <Reveal immediate delay={0.4} as="p" className="max-w-[360px] text-[17px] leading-[1.6] text-text-2">
          {t("desc")}
        </Reveal>
      </header>
      <div className="lg:px-12">
        <ChatRoom
          viewer={user ? { name: user.name, image: user.image, isAdmin: user.isAdmin } : null}
          signInCallback={`/${locale}/chat`}
          initial={initial}
          // eslint-disable-next-line react-hooks/purity -- request time for the day separators
          now={Date.now()}
        />
      </div>
      <div className="max-lg:hidden">
        <Footer />
      </div>
    </>
  );
}
