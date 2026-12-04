"use client";

import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";

import { fieldErrors } from "./errors";

type Toast = { id: number; message: string; tone: "ok" | "error" };
const EVENT = "admin:toast";

/** zod issues arrive as JSON; show them as "field: message" instead. */
const readable = (message: string) => {
  const fields = fieldErrors(message);
  return fields ? Object.entries(fields).map(([field, error]) => `${field}: ${error}`).join(" · ") : message;
};

/** Fire-and-forget notification: toast("Saved") / toast(error, "error"). */
export const toast = (message: string, tone: Toast["tone"] = "ok") =>
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { message: readable(message), tone } }));

/** Shows a result from an admin server action as a toast; returns ok. */
export const toastResult = (result: { ok: boolean; error?: string }, success: string) => {
  toast(result.ok ? success : (result.error ?? "Something went wrong"), result.ok ? "ok" : "error");
  return result.ok;
};

export const Toaster = () => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    let id = 0;
    const onToast = (e: Event) => {
      const { message, tone } = (e as CustomEvent<Omit<Toast, "id">>).detail;
      const next = { id: ++id, message, tone };
      setToasts((t) => [...t.slice(-3), next]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== next.id)), 3500);
    };
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-[100] flex flex-col items-end gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex animate-[toast-in_0.35s_cubic-bezier(0.16,1,0.3,1)] items-center gap-2.5 rounded-[12px] border bg-surface px-4 py-3 text-[13px] text-text shadow-[0_12px_32px_#00000066]",
            t.tone === "ok" ? "border-border" : "border-[#EF444466]",
          )}
        >
          {t.tone === "ok" ? <Check className="size-4 text-[#22C55E]" /> : <X className="size-4 text-[#EF4444]" />}
          {t.message}
        </div>
      ))}
    </div>
  );
};
