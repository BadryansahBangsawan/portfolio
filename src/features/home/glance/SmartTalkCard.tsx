"use client";

import { ArrowUp, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { useRouter } from "@/i18n/navigation";

import { GlanceCard } from "./GlanceCard";

/** Teaser for Smart Talk: a typing placeholder; submitting opens the full chat. */
export const SmartTalkCard = ({ suggestions, examples }: { suggestions: string[]; examples: string[] }) => {
  const t = useTranslations("Home");
  const router = useRouter();
  const [value, setValue] = useState("");
  const [typed, setTyped] = useState("");
  const focused = useRef(false);

  // Type out example questions one character at a time while the field is idle.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !examples.length) return;
    let example = 0;
    let char = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const text = examples[example];
      if (!focused.current) {
        char += deleting ? -1 : 1;
        setTyped(text.slice(0, char));
      }
      let delay = deleting ? 28 : 55;
      if (!deleting && char >= text.length) {
        deleting = true;
        delay = 1800;
      } else if (deleting && char <= 0) {
        deleting = false;
        example = (example + 1) % examples.length;
        delay = 400;
      }
      timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, 900);
    return () => clearTimeout(timer);
  }, [examples]);

  const ask = (question: string) => {
    const q = question.trim();
    router.push(q ? `/smart-talk?q=${encodeURIComponent(q)}` : "/smart-talk");
  };

  return (
    <GlanceCard
      icon={<Sparkles />}
      caption={t("smartTalk")}
      right="OmniRoute"
      className="lg:h-full"
      style={{
        background:
          "radial-gradient(160% 160% at 100% 0%, var(--accent-soft) 0%, var(--surface) 70%)",
      }}
    >
      <p className="font-display text-[22px] font-semibold tracking-[-0.5px] text-text lg:text-[26px] lg:tracking-[-0.6px]">
        {t("smartTalkHeadline")}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(value);
        }}
        className="flex items-center gap-2 rounded-[14px] border border-border bg-bg py-1.5 pr-1.5 pl-3.5 focus-within:border-accent lg:gap-2.5 lg:py-2 lg:pr-2 lg:pl-4"
      >
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => (focused.current = true)}
          onBlur={() => (focused.current = false)}
          placeholder={typed ? `${typed}|` : t("smartTalkPlaceholder")}
          aria-label={t("smartTalkHeadline")}
          className="min-w-0 flex-1 bg-transparent text-[14px] text-text outline-none placeholder:text-text"
        />
        <button
          type="submit"
          aria-label={t("send")}
          className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-accent text-on-accent transition-transform active:scale-90"
        >
          <ArrowUp className="size-[18px]" />
        </button>
      </form>
      <div className="flex flex-wrap gap-1.5 lg:gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => ask(s)}
            className="rounded-full border border-border px-3 py-1.5 font-mono text-[12px] leading-none text-text-2 transition-colors hover:border-text-3 hover:text-text"
          >
            {s}
          </button>
        ))}
      </div>
    </GlanceCard>
  );
};
