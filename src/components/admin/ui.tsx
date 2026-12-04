"use client";

import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Admin section card: title/sub head + body (Pencil admin panels). */
export const Panel = ({
  title,
  sub,
  actions,
  danger = false,
  className,
  children,
}: {
  title?: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  danger?: boolean;
  className?: string;
  children?: ReactNode;
}) => (
  <section
    className={cn(
      "flex flex-col gap-4 rounded-[16px] border p-5",
      danger ? "border-[#EF444466]" : "border-border bg-surface",
      className,
    )}
  >
    {(title || actions) && (
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-[3px]">
          {title && <h2 className={cn("text-[15px] font-semibold", danger ? "text-[#EF4444]" : "text-text")}>{title}</h2>}
          {sub && <p className="text-[12px] text-text-3">{sub}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
    )}
    {children}
  </section>
);

export const Field = ({
  label,
  hint,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <label className={cn("flex min-w-0 flex-col gap-[7px]", className)}>
    <span className="flex items-center justify-between gap-2 text-[12px] font-medium text-text-2">
      {label}
      {hint && <span className="font-mono text-[11px] font-normal text-text-3">{hint}</span>}
    </span>
    {children}
  </label>
);

/** Shared input look: bg well, hairline border, ember focus ring. */
export const inputClass =
  "w-full rounded-[10px] border border-border bg-bg px-3 py-2.5 text-[13px] leading-[1.5] text-text outline-none transition-[border-color,box-shadow] placeholder:text-text-3 focus:border-accent focus:shadow-[0_0_0_0.5px_var(--accent)] disabled:opacity-60";

export const Switch = ({
  checked,
  onChange,
  label,
  sub,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: ReactNode;
  sub?: ReactNode;
  disabled?: boolean;
}) => (
  <label className={cn("flex items-center gap-3", disabled && "opacity-60")}>
    {(label || sub) && (
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {label && <span className="text-[13px] font-medium text-text">{label}</span>}
        {sub && <span className="text-[11px] text-text-3">{sub}</span>}
      </span>
    )}
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors",
        checked ? "justify-end bg-accent" : "justify-start bg-surface-2",
      )}
    >
      <span className="size-4 rounded-full bg-white shadow-[0_1px_2px_#0000004d] transition-transform" />
    </button>
  </label>
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger" | "subtle";
  icon?: ReactNode;
  loading?: boolean;
  size?: "sm" | "md";
};

const buttonVariants = {
  primary: "bg-accent text-on-accent hover:brightness-110",
  ghost: "border border-border bg-surface text-text hover:bg-surface-2 [&_svg]:text-text-2",
  danger: "border border-[#EF4444] text-[#EF4444] hover:bg-[#EF44441a]",
  subtle: "text-text-2 hover:bg-surface-2 hover:text-text",
};

export const AdminButton = ({
  variant = "ghost",
  icon,
  loading,
  size = "md",
  className,
  children,
  disabled,
  ...props
}: ButtonProps) => (
  <button
    type="button"
    disabled={disabled || loading}
    className={cn(
      "inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition-[background-color,filter,opacity] disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
      size === "md" ? "rounded-full px-4 py-2.5 text-[14px]" : "rounded-[10px] px-3 py-2 text-[13px]",
      buttonVariants[variant],
      className,
    )}
    {...props}
  >
    {loading ? <Loader2 className="animate-spin" /> : icon}
    {children}
  </button>
);

export const Badge = ({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "accent" | "green" | "amber" | "red";
  className?: string;
  children: ReactNode;
}) => (
  <span
    className={cn(
      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] leading-[14px] uppercase",
      {
        neutral: "bg-surface-2 text-text-2",
        accent: "bg-accent-soft text-accent",
        green: "bg-[#22C55E1f] text-[#22C55E]",
        amber: "bg-[#F59E0B1f] text-[#F59E0B]",
        red: "bg-[#EF44441f] text-[#EF4444]",
      }[tone],
      className,
    )}
  >
    {children}
  </span>
);

/** Page title row: optional back link, title + status line, actions. */
export const PageHeader = ({
  title,
  sub,
  back,
  status,
  actions,
}: {
  title: ReactNode;
  sub?: ReactNode;
  back?: string;
  status?: ReactNode;
  actions?: ReactNode;
}) => (
  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
    <div className="flex min-w-0 items-center gap-3.5">
      {back && (
        <Link href={back} aria-label="Back" className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-border bg-surface text-text hover:bg-surface-2">
          <ArrowLeft className="size-4" />
        </Link>
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="truncate font-display text-[26px] font-semibold tracking-[-0.6px] text-text">{title}</h1>
        {sub && <p className="text-[13px] text-text-2">{sub}</p>}
        {status && <p className="flex items-center gap-1.5 font-mono text-[11px] text-text-3">{status}</p>}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);

export const EmptyState = ({ icon, title, children }: { icon?: ReactNode; title: ReactNode; children?: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 rounded-[14px] border border-dashed border-border px-6 py-12 text-center">
    {icon && <span className="mb-1 text-text-3 [&_svg]:size-6">{icon}</span>}
    <p className="text-[14px] font-medium text-text">{title}</p>
    {children && <div className="text-[13px] text-text-3">{children}</div>}
  </div>
);
