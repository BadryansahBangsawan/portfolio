import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Dashboard section card: icon box + title/sub header, optional right slot. */
export const Panel = ({
  icon,
  title,
  sub,
  right,
  children,
}: {
  icon: ReactNode;
  title: string;
  sub: string;
  right?: ReactNode;
  children: ReactNode;
}) => (
  <section className="flex flex-col gap-5 rounded-[22px] border border-border bg-surface p-5 lg:gap-7 lg:rounded-[28px] lg:p-8">
    <header className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-surface-2 text-text [&_svg]:size-5">{icon}</span>
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.5px] text-text lg:text-[24px]">{title}</h2>
          <p className="text-[13px] text-text-2 lg:text-[14px]">{sub}</p>
        </div>
      </div>
      {right}
    </header>
    {children}
  </section>
);

/** Small stat tile: mono key, big number, optional unit. */
export const StatTile = ({
  label,
  value,
  unit,
  accent = false,
  className,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  accent?: boolean;
  className?: string;
}) => (
  <div className={cn("flex flex-col gap-2 rounded-[16px] border border-border bg-bg p-4 lg:p-5", className)}>
    <span className="font-mono text-[11px] leading-none tracking-[0.5px] text-text-3 uppercase">{label}</span>
    <span className="flex items-end gap-1.5">
      <span className={cn("font-display text-[28px] leading-[1.2] font-semibold tracking-[-1px] lg:text-[36px] lg:tracking-[-1.2px]", accent ? "text-accent" : "text-text")}>
        {value}
      </span>
      {unit && <span className="pb-1.5 font-mono text-[12px] text-text-3">{unit}</span>}
    </span>
  </div>
);
