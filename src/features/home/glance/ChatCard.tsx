import { MessagesSquare } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { GoogleIcon } from "@/components/ui/BrandIcons";
import { Link } from "@/i18n/navigation";
import { getSessionUser } from "@/server/auth/session";
import { getChatTeaser } from "@/server/queries/chat";

import { GlanceCard } from "./GlanceCard";

const SWATCHES = ["#FF5A1F", "#7C3AED", "#0EA5E9", "#22C55E"];

export const ChatCard = async () => {
  const [t, format, chat, user] = await Promise.all([
    getTranslations("Home"),
    getFormatter(),
    getChatTeaser(),
    getSessionUser(),
  ]);

  return (
    <GlanceCard icon={<MessagesSquare />} caption={t("chatRoom")} className="h-full">
      <div className="flex items-center">
        {chat.people.map((p, i) => (
          <span
            key={`${p.name}-${i}`}
            title={p.name}
            className="-ml-2.5 grid size-8 place-items-center overflow-hidden rounded-full border-2 border-surface text-[12px] font-semibold text-white first:ml-0 lg:size-9"
            style={{ background: SWATCHES[i % SWATCHES.length] }}
          >
            {p.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- Google avatar
              <img src={p.image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              p.name.charAt(0).toUpperCase()
            )}
          </span>
        ))}
        {chat.visitorCount > 0 && (
          <span className="pl-[18px] font-mono text-[12px] text-text-2 max-lg:hidden">
            {t("visitors", { count: chat.visitorCount })}
          </span>
        )}
      </div>

      {chat.latest ? (
        <div className="hidden flex-col gap-1.5 rounded-[14px] rounded-bl-[4px] bg-surface-2 px-3.5 py-3 lg:flex">
          <span className="font-mono text-[11px] text-text-3">
            {chat.latest.name} · {format.relativeTime(chat.latest.createdAt)}
          </span>
          <span className="line-clamp-2 text-[14px] text-text">{chat.latest.message}</span>
        </div>
      ) : (
        <p className="text-[14px] text-text-2">{t("chatEmpty")}</p>
      )}

      <Link href="/chat" className="mt-auto flex items-center gap-2 text-[13px] font-medium text-text hover:text-accent lg:text-[14px]">
        {!user && <GoogleIcon className="size-4 shrink-0" />}
        {user ? t("openChat") : t("joinChat")}
      </Link>
    </GlanceCard>
  );
};
