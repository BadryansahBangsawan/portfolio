import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Shared shell for the "At a Glance" bento cards: caption row + body. */
export const GlanceCard = ({
  icon,
  caption,
  right,
  className,
  style,
  children,
}: {
  icon: ReactNode;
  caption: string;
  right?: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  children: ReactNode;
}) => (
  <article
    data-glance-card=""
    style={style}
    className={cn(
      "flex h-full flex-col gap-3.5 rounded-[20px] border border-border bg-surface p-[18px] lg:gap-4 lg:p-6",
      className,
    )}
  >
    <header className="flex items-center gap-2 text-text-3 [&_svg]:size-4">
      {icon}
      <span className="flex-1 truncate font-mono text-[11px] leading-none uppercase lg:text-[12px]">
        {caption}
      </span>
      {right && <span className="font-mono text-[11px] leading-none lg:text-[12px]">{right}</span>}
    </header>
    {children}
  </article>
);
