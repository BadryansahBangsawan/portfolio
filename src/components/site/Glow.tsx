import { cn } from "@/lib/cn";

/** The blurred ember ellipse behind the top-right of every page. */
export const Glow = ({ className }: { className?: string }) => (
  <div
    aria-hidden
    className={cn(
      "pointer-events-none absolute -top-[260px] right-[-180px] -z-10 h-[620px] w-[760px] rounded-full bg-accent opacity-[0.22] blur-[180px] max-lg:-top-[200px] max-lg:right-[-140px] max-lg:h-[380px] max-lg:w-[420px] max-lg:blur-[120px] light:opacity-[0.16]",
      className,
    )}
  />
);
