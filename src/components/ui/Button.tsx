import type { ComponentProps, ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

/** Button/Primary and Button/Ghost from the Pencil component set. */
type Variant = "primary" | "ghost";

const base =
  "group inline-flex items-center justify-center gap-2.5 rounded-full px-[22px] py-[14px] text-[15px] font-semibold leading-none transition-[transform,background-color,opacity] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[18px] [&_svg]:shrink-0";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent hover:brightness-110",
  ghost:
    "border border-border bg-surface text-text hover:bg-surface-2 [&_svg]:text-accent",
};

type Common = {
  variant?: Variant;
  icon?: ReactNode;
  /** Icon placement; the design puts it after the label on primary buttons. */
  iconPosition?: "start" | "end";
  className?: string;
  children: ReactNode;
};

const Content = ({ icon, iconPosition, children }: Common) => (
  <>
    {icon && iconPosition === "start" && icon}
    <span>{children}</span>
    {icon && iconPosition !== "start" && icon}
  </>
);

export const ButtonLink = ({
  variant = "primary",
  icon,
  iconPosition = variant === "ghost" ? "start" : "end",
  className,
  children,
  ...props
}: Common & Omit<ComponentProps<typeof Link>, "children">) => (
  <Link className={cn(base, variants[variant], className)} {...props}>
    <Content icon={icon} iconPosition={iconPosition}>
      {children}
    </Content>
  </Link>
);
