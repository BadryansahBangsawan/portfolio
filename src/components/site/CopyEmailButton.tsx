"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** Ember pill with the email address; click copies it (mailto as fallback). */
export const CopyEmailButton = ({
  email,
  copyLabel,
  copiedLabel,
}: {
  email: string;
  copyLabel: string;
  copiedLabel: string;
}) => {
  const [copied, setCopied] = useState(false);

  return (
    <a
      href={`mailto:${email}`}
      onClick={async (e) => {
        if (!navigator.clipboard) return;
        e.preventDefault();
        await navigator.clipboard.writeText(email);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      aria-label={`${copyLabel}: ${email}`}
      className="flex items-center justify-center gap-2.5 rounded-full bg-accent px-[22px] py-[14px] text-[15px] font-semibold text-on-accent transition-[filter] hover:brightness-110"
    >
      <span aria-live="polite">{copied ? copiedLabel : email}</span>
      {copied ? <Check className="size-[18px]" /> : <Copy className="size-[18px]" />}
    </a>
  );
};
