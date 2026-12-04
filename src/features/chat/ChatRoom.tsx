"use client";

import { ArrowUp, Check, Copy, Info, LogOut, Pin, Reply, ShieldCheck, Smile, SmilePlus, Trash2, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { GoogleSignInButton } from "@/features/auth/GoogleSignInButton";
import { authClient } from "@/lib/auth-client";
import { COMPOSER_EMOJI, REACTIONS } from "@/lib/chat";
import { SmartTalkOrb } from "@/components/ui/SmartTalkOrb";
import { cn } from "@/lib/cn";
import { FULL_MOTION, gsap } from "@/lib/gsap";
import type { ChatMessage } from "@/server/chat";

import { useChatRoom } from "./useChatRoom";

export type Viewer = { name: string; image: string | null; isAdmin: boolean } | null;

const SWATCHES = ["#FF5A1F", "#7C3AED", "#0EA5E9", "#22C55E", "#F59E0B", "#EC4899"];
const swatch = (name: string) => SWATCHES[[...name].reduce((h, c) => h + c.charCodeAt(0), 0) % SWATCHES.length];

const Avatar = ({ name, image, author, bot, size = 36 }: { name: string; image: string | null; author?: boolean; bot?: boolean; size?: number }) =>
  // The @cs bot wears Smart Talk's orb.
  bot ? (
    <SmartTalkOrb size={size} className="border-2 border-surface" />
  ) : (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-surface font-display font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.36, background: author ? "var(--text)" : swatch(name) }}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- Google avatar
        <img src={image} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
      ) : author ? (
        <span className="text-bg">bb.</span>
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </span>
  );

const dayKey = (ts: number) => new Date(ts).toDateString();

export const ChatRoom = ({
  viewer,
  signInCallback,
  initial,
  now,
}: {
  viewer: Viewer;
  signInCallback: string;
  initial: { messages: ChatMessage[]; total: number };
  /** Server render time, so "Today" / "Yesterday" match on both sides. */
  now: number;
}) => {
  const t = useTranslations("Chat");
  const format = useFormatter();
  const chat = useChatRoom(initial);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [reactFor, setReactFor] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const seen = useRef(new Set<string>());

  const pinned = useMemo(() => chat.messages.filter((m) => m.isPinned).at(-1), [chat.messages]);

  // Stick to the bottom and animate messages that arrive after the first paint.
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const fresh = chat.messages.filter((m) => !seen.current.has(m.id));
    const first = seen.current.size === 0;
    fresh.forEach((m) => seen.current.add(m.id));
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (first || nearBottom || fresh.some((m) => m.mine)) el.scrollTo({ top: el.scrollHeight, behavior: first ? "auto" : "smooth" });
    if (!first && fresh.length && matchMedia(FULL_MOTION).matches) {
      const nodes = fresh.map((m) => el.querySelector(`[data-msg="${m.id}"]`)).filter(Boolean);
      gsap.from(nodes, { y: 14, opacity: 0, scale: 0.98, duration: 0.5, stagger: 0.05, ease: "expo.out" });
    }
  }, [chat.messages]);

  useEffect(() => {
    if (!reactFor && !emojiOpen) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest("[data-popover]")) {
        setReactFor(null);
        setEmojiOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [reactFor, emojiOpen]);

  const submit = async () => {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    setError(null);
    const result = await chat.send(value, replyTo?.id);
    setSending(false);
    if (result.error) {
      setError(t(`errors.${["closed", "blocked", "rate_limited", "unauthorized"].includes(result.error) ? result.error : "generic"}`));
      return;
    }
    setText("");
    setReplyTo(null);
    input.current?.focus();
  };

  const time = (ts: number) => format.dateTime(new Date(ts), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const dayLabel = (ts: number) => {
    const today = new Date(now);
    const yesterday = new Date(now - 86_400_000);
    if (dayKey(ts) === today.toDateString()) return t("today");
    if (dayKey(ts) === yesterday.toDateString()) return t("yesterday");
    return format.dateTime(new Date(ts), { day: "numeric", month: "short", year: today.getFullYear() === new Date(ts).getFullYear() ? undefined : "numeric" });
  };

  const people = chat.people.length
    ? chat.people
    : [...new Map(chat.messages.filter((m) => !m.isBot).map((m) => [m.name, { name: m.name, image: m.image }])).values()].slice(-4);

  const action = "grid size-7 place-items-center rounded-[8px] text-text-2 transition-colors hover:bg-surface-2 hover:text-text";

  return (
    <div className="flex h-[calc(100dvh-56px-88px)] flex-col overflow-hidden bg-surface lg:h-[672px] lg:rounded-[28px] lg:border lg:border-border">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3 lg:px-6 lg:py-[18px]">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex">
            {people.map((p, i) => (
              <span key={`${p.name}-${i}`} className={cn(i > 0 && "-ml-2")}>
                <Avatar name={p.name} image={p.image} size={30} />
              </span>
            ))}
          </div>
          <div className="min-w-0">
            <p className="font-display text-[20px] font-semibold text-text lg:font-body lg:text-[15px]">
              <span className="lg:hidden">{t("roomShort")}</span>
              <span className="max-lg:hidden">{t("room")}</span>
            </p>
            <p className="flex items-center gap-1.5 font-mono text-[11px] text-text-3">
              <span className={cn("size-1.5 rounded-full", chat.live ? "bg-[#22C55E]" : "bg-text-3")} />
              {chat.online !== null ? t("online", { count: chat.online }) : t("connecting")}
              <span className="max-lg:hidden"> · {t("messages", { count: chat.total })}</span>
            </p>
          </div>
        </div>
        {viewer ? (
          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-[12px] text-text-2 lg:inline">{t("signedInAs", { name: viewer.name.split(" ")[0] })}</span>
            <Avatar name={viewer.name} image={viewer.image} author={viewer.isAdmin} size={30} />
            <button
              type="button"
              onClick={() => authClient.signOut().then(() => location.reload())}
              className="flex items-center gap-1.5 rounded-full border border-border px-3 py-[7px] text-[13px] text-text-2 hover:text-text"
            >
              <LogOut className="size-3.5" />
              <span className="max-lg:hidden">{t("signOut")}</span>
            </button>
          </div>
        ) : (
          <span className="grid size-9 place-items-center rounded-full border border-border bg-surface text-text-2 lg:hidden" title={t("info")}>
            <Info className="size-4" />
          </span>
        )}
      </header>

      {pinned && (
        <div className="flex items-center gap-2.5 border-b border-border bg-accent-soft px-5 py-2.5 text-[13px] lg:px-8">
          <Pin className="size-3.5 shrink-0 text-accent" />
          <span className="font-semibold text-text">{pinned.name}:</span>
          <span className="truncate text-text-2">{pinned.message}</span>
        </div>
      )}

      {/* Messages */}
      <div ref={list} className="flex flex-1 flex-col gap-[22px] overflow-y-auto overscroll-contain px-5 py-6 lg:px-8 lg:py-7" aria-live="polite">
        {chat.messages.length === 0 && <p className="m-auto text-[14px] text-text-3">{t("empty")}</p>}
        {chat.messages.map((m, i) => {
          const newDay = i === 0 || dayKey(chat.messages[i - 1].createdAt) !== dayKey(m.createdAt);
          const mine = !!m.mine;
          return (
            <div key={m.id} className="flex flex-col gap-[22px]">
              {newDay && (
                <div className="flex items-center gap-3.5 font-mono text-[11px] tracking-[1.2px] text-text-3 uppercase">
                  <span className="h-px flex-1 bg-border" />
                  {dayLabel(m.createdAt)}
                  <span className="h-px flex-1 bg-border" />
                </div>
              )}
              <div data-msg={m.id} className={cn("group flex items-end gap-3", mine && "flex-row-reverse")}>
                {!mine && <Avatar name={m.name} image={m.image} author={m.isAuthor} bot={m.isBot} />}
                <div className={cn("flex max-w-[82%] min-w-0 flex-col gap-1.5 lg:max-w-[560px]", mine && "items-end")}>
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-text">{m.name}</span>
                    {m.isAuthor && <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[10px] text-accent">{t("author")}</span>}
                    {m.isBot && <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[10px] text-text-2">{t("bot")}</span>}
                    <span className="font-mono text-[11px] text-text-3">{time(m.createdAt)}</span>
                  </div>
                  {m.replyTo && (
                    <p className="max-w-full truncate border-l border-border pl-2.5 text-[12px] text-text-3">
                      ↳ {m.replyTo.name}: {m.replyTo.excerpt}
                    </p>
                  )}
                  <p
                    className={cn(
                      "px-4 py-3 text-[15px] leading-[1.5] break-words whitespace-pre-wrap",
                      mine ? "rounded-[18px] rounded-br-[4px] bg-accent text-on-accent" : "rounded-[18px] rounded-bl-[4px] bg-surface-2 text-text",
                    )}
                  >
                    {m.message}
                  </p>
                  {m.reactions.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {m.reactions.map((r) => (
                        <button
                          key={r.emoji}
                          type="button"
                          disabled={!viewer}
                          onClick={() => chat.react(m.id, r.emoji)}
                          className={cn(
                            "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[12px]",
                            m.myReactions?.includes(r.emoji) ? "border-accent bg-accent-soft text-text" : "border-border text-text-2",
                          )}
                        >
                          {r.emoji} <span className="font-mono text-[11px]">{r.count}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {/* Hover actions */}
                <div className="relative mb-1 flex shrink-0 gap-0.5 rounded-[10px] border border-border bg-bg p-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 max-lg:hidden">
                  {viewer && (
                    <button type="button" aria-label={t("reply")} className={action} onClick={() => { setReplyTo(m); input.current?.focus(); }}>
                      <Reply className="size-[15px]" />
                    </button>
                  )}
                  {viewer && (
                    <button type="button" aria-label={t("react")} className={action} onClick={() => setReactFor(reactFor === m.id ? null : m.id)}>
                      <SmilePlus className="size-[15px]" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={t("copy")}
                    className={action}
                    onClick={async () => {
                      await navigator.clipboard?.writeText(m.message);
                      setCopied(m.id);
                      setTimeout(() => setCopied(null), 1500);
                    }}
                  >
                    {copied === m.id ? <Check className="size-[15px] text-accent" /> : <Copy className="size-[15px]" />}
                  </button>
                  {(mine || viewer?.isAdmin) && (
                    <button type="button" aria-label={t("delete")} className={action} onClick={() => chat.remove(m.id)}>
                      <Trash2 className="size-[15px]" />
                    </button>
                  )}
                  {reactFor === m.id && (
                    <div data-popover="" className="absolute bottom-full left-0 z-10 mb-1.5 flex gap-1 rounded-full border border-border bg-surface p-1 shadow-[0_8px_24px_#00000060]">
                      {REACTIONS.map((e) => (
                        <button
                          key={e}
                          type="button"
                          onClick={() => {
                            void chat.react(m.id, e);
                            setReactFor(null);
                          }}
                          className="grid size-8 place-items-center rounded-full text-[17px] transition-transform hover:scale-125"
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {/* Phone: tap-to-reply */}
                {viewer && !mine && (
                  <button type="button" aria-label={t("reply")} onClick={() => { setReplyTo(m); input.current?.focus(); }} className="mb-1 shrink-0 text-text-3 lg:hidden">
                    <Reply className="size-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {chat.typing.length > 0 && (
          <div className="flex items-center gap-2.5">
            <Avatar name={chat.typing[0].name} image={chat.typing[0].image} size={24} />
            <span className="flex gap-1 rounded-full bg-surface-2 px-3 py-2.5">
              {[0, 1, 2].map((d) => (
                <span key={d} className="size-1.5 animate-bounce rounded-full bg-text-2" style={{ animationDelay: `${d * 0.15}s` }} />
              ))}
            </span>
            <span className="font-mono text-[11px] text-text-3">
              {chat.typing.length === 1 ? t("typingOne", { name: chat.typing[0].name.split(" ")[0] }) : t("typingMany", { count: chat.typing.length })}
            </span>
          </div>
        )}
      </div>

      {/* Composer / sign-in gate */}
      {viewer ? (
        <div className="px-4 pt-2 pb-4 lg:px-6 lg:pt-4 lg:pb-6">
          {replyTo && (
            <div className="mb-2 flex items-center gap-2 rounded-[12px] bg-surface-2 px-3 py-2 text-[12px] text-text-2">
              <Reply className="size-3.5 text-accent" />
              <span className="truncate">
                {t("replyingTo", { name: replyTo.name })}: <span className="text-text-3">{replyTo.message}</span>
              </span>
              <button type="button" aria-label={t("cancelReply")} onClick={() => setReplyTo(null)} className="ml-auto text-text-3 hover:text-text">
                <X className="size-3.5" />
              </button>
            </div>
          )}
          {error && <p role="alert" className="mb-2 text-[13px] text-accent">{error}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="relative flex items-center gap-2.5 rounded-[18px] border border-border bg-bg py-2 pr-2 pl-4 focus-within:border-accent"
          >
            <button type="button" aria-label={t("emoji")} onClick={() => setEmojiOpen((o) => !o)} className="text-text-3 hover:text-text">
              <Smile className="size-5" />
            </button>
            {emojiOpen && (
              <div data-popover="" className="absolute bottom-full left-0 z-10 mb-2 grid grid-cols-6 gap-1 rounded-[14px] border border-border bg-surface p-2 shadow-[0_8px_24px_#00000060]">
                {COMPOSER_EMOJI.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => {
                      setText((v) => v + e);
                      setEmojiOpen(false);
                      input.current?.focus();
                    }}
                    className="grid size-9 place-items-center rounded-[10px] text-[18px] hover:bg-surface-2"
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
            <textarea
              ref={input}
              value={text}
              rows={1}
              maxLength={1000}
              onChange={(e) => {
                setText(e.target.value);
                chat.notifyTyping();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void submit();
                }
              }}
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              className="max-h-32 min-h-[24px] flex-1 resize-none bg-transparent text-[15px] text-text outline-none placeholder:text-text-3 [field-sizing:content]"
            />
            <span className="hidden font-mono text-[11px] text-text-3 lg:inline">{t("enterHint")}</span>
            <button type="submit" disabled={!text.trim() || sending} aria-label={t("send")} className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-accent text-on-accent transition-[opacity,transform] active:scale-90 disabled:opacity-40">
              <ArrowUp className="size-[18px]" />
            </button>
          </form>
          <p className="mt-2 font-mono text-[10px] text-text-3 max-lg:hidden">{t("botHint")}</p>
        </div>
      ) : (
        <div className="px-4 pt-2 pb-3 lg:px-6 lg:pb-6">
          <div className="flex flex-col gap-3.5 rounded-[22px] border border-border bg-surface p-[18px] lg:flex-row lg:items-center lg:justify-between lg:bg-bg">
            <p className="flex gap-2.5 text-[13px] leading-[1.45] text-text-2 lg:text-[14px]">
              <ShieldCheck className="mt-0.5 size-[18px] shrink-0 text-accent" />
              {t("gate")}
            </p>
            <GoogleSignInButton callbackURL={signInCallback} className="lg:shrink-0" />
          </div>
        </div>
      )}
    </div>
  );
};
