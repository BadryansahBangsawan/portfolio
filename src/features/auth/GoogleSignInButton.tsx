"use client";

import { useState } from "react";

import { GoogleIcon } from "@/components/ui/BrandIcons";
import { signInWithGoogle } from "@/lib/auth-client";
import { cn } from "@/lib/cn";

export const GoogleSignInButton = ({
  callbackURL,
  className,
  label = "Sign in with Google",
}: {
  callbackURL: string;
  className?: string;
  label?: string;
}) => {
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        setPending(true);
        signInWithGoogle(callbackURL).catch(() => setPending(false));
      }}
      className={cn(
        "inline-flex h-[46px] items-center justify-center gap-2.5 rounded-[12px] bg-text px-5 text-[15px] font-semibold text-bg transition-opacity hover:opacity-90 disabled:opacity-60",
        className,
      )}
    >
      <span aria-hidden className="grid size-6 place-items-center rounded-full bg-white">
        <GoogleIcon className="size-4" />
      </span>
      {pending ? "Redirecting…" : label}
    </button>
  );
};
