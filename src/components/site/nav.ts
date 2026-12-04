import {
  FolderKanban,
  House,
  LayoutDashboard,
  Mail,
  MessagesSquare,
  Sparkles,
  User,
  type LucideIcon,
} from "lucide-react";

export type NavKey =
  | "home"
  | "about"
  | "projects"
  | "dashboard"
  | "chat"
  | "smartTalk"
  | "contact";

export type NavItem = { key: NavKey; href: string; icon: LucideIcon };

/** Order matches the desktop dock and the numbered mobile menu (01–07). */
export const NAV: NavItem[] = [
  { key: "home", href: "/", icon: House },
  { key: "about", href: "/about", icon: User },
  { key: "projects", href: "/projects", icon: FolderKanban },
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "chat", href: "/chat", icon: MessagesSquare },
  { key: "smartTalk", href: "/smart-talk", icon: Sparkles },
  { key: "contact", href: "/contact", icon: Mail },
];

export const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
