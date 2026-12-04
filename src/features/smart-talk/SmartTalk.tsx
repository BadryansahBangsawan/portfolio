"use client";

import { ArrowUp, Check, Copy, Languages, Link2, RefreshCw, RotateCcw, Square, ThumbsDown, ThumbsUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { Markdown } from "@/components/ui/Markdown";
import { Link } from "@/i18n/navigation";
import { SmartTalkOrb } from "@/components/ui/SmartTalkOrb";
import { cn } from "@/lib/cn";
import { FULL_MOTION, gsap, SplitText, useGSAP } from "@/lib/gsap";

type Turn = {
  id: string;
  role: "user" | "assistant";
  content: string;
  logId?: number;
  feedback?: 1 | -1;
  error?: string;
  streaming?: boolean;
};

const STORE = "smart-talk:v1";
const uid = () => Math.random().toString(36).slice(2, 10);

/** Internal page paths the answer mentions, shown as source chips. */
const sourcesOf = (text: string) =>
  [...new Set(text.match(/(?<![\w/.])\/(projects(?:\/[a-z0-9-]+)?|about|contact|dashboard|chat|smart-talk)\b/g) ?? [])].slice(0, 4);

export const SmartTalk = ({ suggestions, initialQuestion }: { suggestions: string[]; initialQuestion?: string }) => {
  const t = useTranslations("SmartTalk");
  const locale = useLocale();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const session = useRef<string>("");
  const abort = useRef<AbortController | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const asked = useRef(false);

  // Restore the conversation for this tab.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "null") as { session: string; turns: Turn[] } | null;
      session.current = saved?.session ?? crypto.randomUUID();
      // sessionStorage only exists on the client; restoring after hydration
      // avoids a server/client mismatch.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved?.turns?.length) setTurns(saved.turns.map((x) => ({ ...x, streaming: false })));
    } catch {
      session.current = crypto.randomUUID();
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ session: session.current, turns }));
    } catch {}
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  useGSAP(
    () => {
      gsap.matchMedia().add(FULL_MOTION, () => {
        const split = SplitText.create("[data-greet-title]", { type: "chars", mask: "chars" });
        gsap.set("[data-greet] [data-reveal]", { autoAlpha: 1 });
        gsap
          .timeline()
          .from("[data-orb]", { scale: 0, rotate: -90, duration: 1.1, ease: "back.out(1.8)" })
          .from(split.chars, { yPercent: 110, stagger: 0.03, duration: 1 }, "-=0.7")
          .from("[data-greet-desc], [data-composer] > *", { autoAlpha: 0, y: 16, stagger: 0.08, duration: 0.8 }, "-=0.6");
        gsap.to("[data-orb]", { rotate: 360, duration: 18, ease: "none", repeat: -1 });
        return () => split.revert();
      });
    },
    { scope: root },
  );

  const ask = useCallback(
    async (question: string, history: Turn[]) => {
      const q = question.trim();
      if (!q || busy) return;
      const user: Turn = { id: uid(), role: "user", content: q };
      const answerId = uid();
      const next = [...history, user];
      setTurns([...next, { id: answerId, role: "assistant", content: "", streaming: true }]);
      setInput("");
      setBusy(true);
      const update = (patch: Partial<Turn>) =>
        setTurns((all) => all.map((x) => (x.id === answerId ? { ...x, ...patch } : x)));

      const controller = new AbortController();
      abort.current = controller;
      try {
        const res = await fetch("/api/smart-talk", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            sessionId: session.current,
            locale,
            messages: next.filter((x) => !x.error).map(({ role, content }) => ({ role, content })),
          }),
        });
        if (!res.ok || !res.body) {
          const { error } = (await res.json().catch(() => ({}))) as { error?: string };
          update({ streaming: false, error: ["rate_limited", "unavailable", "disabled"].includes(error ?? "") ? error : "generic" });
          return;
        }
        const logId = Number(res.headers.get("x-log-id")) || undefined;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let text = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          text += decoder.decode(value, { stream: true });
          update({ content: text, logId });
        }
        update({ streaming: false, logId, error: text ? undefined : "generic" });
      } catch (error) {
        update({ streaming: false, error: (error as Error).name === "AbortError" ? undefined : "generic" });
      } finally {
        setBusy(false);
        abort.current = null;
      }
    },
    [busy, locale],
  );

  // Question handed over from the Home teaser (?q=…).
  useEffect(() => {
    if (!initialQuestion || asked.current || !session.current) return;
    asked.current = true;
    void ask(initialQuestion, []);
    window.history.replaceState(null, "", window.location.pathname);
  }, [initialQuestion, ask]);

  const feedback = async (turn: Turn, value: 1 | -1) => {
    const nextValue = turn.feedback === value ? 0 : value;
    setTurns((all) => all.map((x) => (x.id === turn.id ? { ...x, feedback: nextValue || undefined } : x)));
    if (turn.logId) {
      await fetch("/api/smart-talk/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ logId: turn.logId, sessionId: session.current, value: nextValue }),
      });
    }
  };

  const regenerate = (index: number) => {
    const history = turns.slice(0, index);
    const question = history.findLast((x) => x.role === "user");
    if (question) void ask(question.content, history.slice(0, history.lastIndexOf(question)));
  };

  const iconButton = "grid size-8 place-items-center rounded-[8px] text-text-3 transition-colors hover:bg-surface-2 hover:text-text";

  return (
    <div ref={root} className="mx-auto flex w-full max-w-[820px] flex-col gap-10 px-5 pt-8 lg:px-0 lg:pt-14">
      <div data-greet="" className={cn("flex flex-col items-center gap-5 text-center", turns.length && "max-lg:hidden lg:gap-4")}>
        <span data-orb="">
          <SmartTalkOrb size={72} className="shadow-[0_0_40px_#ff5a1f55]" />
        </span>
        <h1 data-greet-title="" data-reveal="" className="font-display text-[52px] leading-none font-bold tracking-[-2.3px] text-text lg:text-[80px] lg:tracking-[-3.5px]">
          {t("titleL1")} <span className="font-serif font-normal tracking-[-1.6px] italic">{t("titleL2")}</span>
        </h1>
        <p data-greet-desc="" className="max-w-[560px] text-[15px] leading-[1.6] text-text-2 lg:text-[17px]">
          {t("desc")}
        </p>
      </div>

      {turns.length > 0 && (
        <div className="flex flex-col gap-7" aria-live="polite">
          {turns.map((turn, i) =>
            turn.role === "user" ? (
              <div key={turn.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-[20px] rounded-br-[4px] bg-surface-2 px-[18px] py-3.5 text-[15px] text-text">{turn.content}</p>
              </div>
            ) : (
              <div key={turn.id} className="flex gap-3 lg:gap-4">
                <SmartTalkOrb size={36} className="shadow-[0_0_40px_#ff5a1f55]" />
                <div className="flex min-w-0 flex-1 flex-col gap-3.5">
                  <p className="font-mono text-[11px] text-text-3">
                    {t("assistant")}  ·  {t("justNow")}
                  </p>
                  {turn.error ? (
                    <div className="flex flex-col items-start gap-3">
                      <p className="text-[15px] text-text-2">{t(`errors.${turn.error}`)}</p>
                      <button type="button" onClick={() => regenerate(i)} className="flex items-center gap-1.5 font-mono text-[12px] text-accent">
                        <RotateCcw className="size-3.5" /> {t("retry")}
                      </button>
                    </div>
                  ) : (
                    <div className={cn("[&_p]:text-text [&_p]:lg:text-[16px]", turn.streaming && "after:ml-0.5 after:inline-block after:h-4 after:w-2 after:animate-pulse after:bg-accent")}>
                      {turn.content ? (
                        <Markdown className="gap-3.5">{turn.content}</Markdown>
                      ) : (
                        <span className="flex gap-1 py-2" aria-label="…">
                          {[0, 1, 2].map((d) => (
                            <span key={d} className="size-1.5 animate-bounce rounded-full bg-text-2" style={{ animationDelay: `${d * 0.15}s` }} />
                          ))}
                        </span>
                      )}
                    </div>
                  )}
                  {!turn.streaming && !turn.error && turn.content && (
                    <>
                      {sourcesOf(turn.content).length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {sourcesOf(turn.content).map((path) => (
                            <Link key={path} href={path} className="flex items-center gap-1.5 rounded-[8px] border border-border bg-surface px-2.5 py-[5px] font-mono text-[12px] text-text-2 hover:text-text">
                              <Link2 className="size-3 text-text-3" />
                              {path}
                            </Link>
                          ))}
                        </div>
                      )}
                      <div className="flex gap-1">
                        <button
                          type="button"
                          aria-label={t("copy")}
                          onClick={async () => {
                            await navigator.clipboard?.writeText(turn.content);
                            setCopied(turn.id);
                            setTimeout(() => setCopied(null), 1500);
                          }}
                          className={iconButton}
                        >
                          {copied === turn.id ? <Check className="size-4 text-accent" /> : <Copy className="size-4" />}
                        </button>
                        <button type="button" aria-label={t("helpful")} aria-pressed={turn.feedback === 1} onClick={() => feedback(turn, 1)} className={cn(iconButton, turn.feedback === 1 && "text-accent")}>
                          <ThumbsUp className="size-4" />
                        </button>
                        <button type="button" aria-label={t("notHelpful")} aria-pressed={turn.feedback === -1} onClick={() => feedback(turn, -1)} className={cn(iconButton, turn.feedback === -1 && "text-accent")}>
                          <ThumbsDown className="size-4" />
                        </button>
                        <button type="button" aria-label={t("regenerate")} onClick={() => regenerate(i)} className={iconButton}>
                          <RefreshCw className="size-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ),
          )}
          <div ref={end} className="scroll-mb-[300px] lg:scroll-mb-[320px]" />
        </div>
      )}

      <div data-composer="" className="sticky bottom-24 z-10 flex flex-col gap-3.5 lg:bottom-28">
        {!busy && (
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => ask(s, turns)}
                className="shrink-0 rounded-full border border-border bg-bg/80 px-3 py-1.5 text-[13px] text-text-2 backdrop-blur transition-colors hover:border-text-3 hover:text-text"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input, turns);
          }}
          className="flex flex-col gap-4 rounded-[22px] border border-border bg-surface/95 pt-[18px] pr-[18px] pb-3.5 pl-5 shadow-[0_16px_40px_#00000040] backdrop-blur transition-colors focus-within:border-accent"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void ask(input, turns);
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            className="max-h-40 min-h-[24px] resize-none bg-transparent text-[16px] text-text outline-none placeholder:text-text-3 [field-sizing:content]"
          />
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-mono text-[11px] text-text-3">
              <Languages className="size-4" /> {t("language")}
              {turns.length > 0 && !busy && (
                <button type="button" onClick={() => setTurns([])} className="ml-3 text-text-2 underline-offset-4 hover:underline">
                  {t("newChat")}
                </button>
              )}
            </span>
            {busy ? (
              <button type="button" aria-label={t("stop")} onClick={() => abort.current?.abort()} className="grid size-10 place-items-center rounded-[12px] bg-surface-2 text-text">
                <Square className="size-4 fill-current" />
              </button>
            ) : (
              <button type="submit" aria-label={t("send")} disabled={!input.trim()} className="grid size-10 place-items-center rounded-[12px] bg-accent text-on-accent transition-[opacity,transform] active:scale-90 disabled:opacity-40">
                <ArrowUp className="size-[18px]" />
              </button>
            )}
          </div>
        </form>
        <p className="font-mono text-[11px] text-text-3">{t("disclaimer")}</p>
      </div>
    </div>
  );
};
