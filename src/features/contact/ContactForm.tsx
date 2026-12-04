"use client";

import { Check, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Turnstile } from "@/components/ui/Turnstile";
import { cn } from "@/lib/cn";
import { gsap, useGSAP } from "@/lib/gsap";

type Field = "name" | "email" | "message";
type Status = "idle" | "sending" | "sent";

export const ContactForm = ({ siteKey }: { siteKey: string | null }) => {
  const t = useTranslations("Contact");
  const [values, setValues] = useState({ name: "", email: "", message: "", website: "" });
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<Field[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (status !== "sent") return;
      gsap.from("[data-sent] > *", { autoAlpha: 0, y: 18, stagger: 0.08, duration: 0.7 });
      gsap.from("[data-check]", { scale: 0, rotate: -45, duration: 0.8, ease: "back.out(2.2)" });
    },
    { dependencies: [status], scope: root },
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    setInvalid([]);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, token }),
      });
      if (res.ok) {
        setStatus("sent");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string; issues?: Record<string, string[]> };
      setInvalid(Object.keys(data.issues ?? {}) as Field[]);
      setError(t(`errors.${["invalid", "rate_limited", "captcha"].includes(data.error ?? "") ? data.error : "generic"}`));
    } catch {
      setError(t("errors.generic"));
    }
    setStatus("idle");
    setResetKey((k) => k + 1);
  };

  const field = (name: Field, multiline = false) => {
    const bad = invalid.includes(name);
    const Input = multiline ? "textarea" : "input";
    return (
      <label
        className={cn(
          "group flex flex-col gap-2.5 border-b pb-3 transition-colors focus-within:border-accent",
          bad ? "border-accent" : "border-border",
        )}
      >
        <span className={cn("font-mono text-[11px] tracking-[1.2px] uppercase transition-colors group-focus-within:text-accent", bad ? "text-accent" : "text-text-3")}>
          {t(name)}
        </span>
        <Input
          name={name}
          type={name === "email" ? "email" : "text"}
          required
          rows={multiline ? 4 : undefined}
          maxLength={multiline ? 4000 : 160}
          value={values[name]}
          aria-invalid={bad || undefined}
          onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
          placeholder={t(`${name}Ph`)}
          className="resize-none bg-transparent text-[17px] text-text outline-none placeholder:text-text-3"
        />
      </label>
    );
  };

  return (
    <div ref={root} className="flex flex-col gap-8 rounded-[24px] border border-border bg-surface p-6 lg:w-[520px] lg:shrink-0 lg:self-start lg:rounded-[28px] lg:p-9">
      {status === "sent" ? (
        <div data-sent="" className="flex flex-col items-start gap-5 py-6">
          <span data-check="" className="grid size-14 place-items-center rounded-full bg-accent text-on-accent">
            <Check className="size-7" />
          </span>
          <h2 className="font-display text-[32px] font-semibold tracking-[-1px] text-text">{t("sentTitle")}</h2>
          <p className="text-[16px] leading-[1.6] text-text-2">{t("sentBody", { name: values.name.split(" ")[0] })}</p>
          <button
            type="button"
            onClick={() => {
              setValues({ name: "", email: "", message: "", website: "" });
              setStatus("idle");
              setResetKey((k) => k + 1);
            }}
            className="font-mono text-[13px] text-accent"
          >
            {t("sendAnother")} →
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-8" noValidate={false}>
          <h2 className="font-display text-[24px] font-semibold tracking-[-0.6px] text-text lg:text-[26px]">{t("formHeading")}</h2>
          {field("name")}
          {field("email")}
          {field("message", true)}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            value={values.website}
            onChange={(e) => setValues((v) => ({ ...v, website: e.target.value }))}
            className="hidden"
          />
          {siteKey && <Turnstile siteKey={siteKey} onToken={setToken} resetKey={resetKey} />}
          {error && (
            <p role="alert" className="rounded-[12px] border border-accent/40 bg-accent-soft px-3.5 py-2.5 text-[14px] text-text">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={status === "sending"}
            className="flex items-center justify-center gap-2.5 rounded-full bg-accent px-[22px] py-[14px] text-[15px] font-semibold text-on-accent transition-[filter,opacity] hover:brightness-110 disabled:opacity-60"
          >
            {status === "sending" ? t("sending") : t("send")}
            <Send className={cn("size-[18px] transition-transform", status === "sending" && "translate-x-1 -translate-y-1")} />
          </button>
        </form>
      )}
    </div>
  );
};
