import { Sparkles } from "lucide-react";

import { cn } from "@/lib/cn";

/** Smart Talk's avatar, also worn by the @cs bot in the chat room. */
export const SmartTalkOrb = ({ size, className }: { size: number; className?: string }) => (
  <span
    aria-hidden
    className={cn("album-fallback relative grid shrink-0 place-items-center rounded-full text-white", className)}
    style={{ width: size, height: size }}
  >
    <Sparkles style={{ width: size * 0.44, height: size * 0.44 }} />
  </span>
);
