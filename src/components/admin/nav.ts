import {
  Bot,
  FolderKanban,
  House,
  Image,
  Inbox,
  LayoutDashboard,
  MessagesSquare,
  Plug,
  Settings,
  Sparkles,
  User,
  type LucideIcon,
} from "lucide-react";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: "projects" | "chat" | "inbox" | "new";
};

/** Sidebar groups, in the order of the Pencil admin frames. */
export const ADMIN_NAV: { group: string | null; items: AdminNavItem[] }[] = [
  { group: null, items: [{ href: "/admin", label: "Overview", icon: LayoutDashboard }] },
  {
    group: "Content",
    items: [
      { href: "/admin/home", label: "Home & Profile", icon: House },
      { href: "/admin/projects", label: "Projects", icon: FolderKanban, badge: "projects" },
      { href: "/admin/about", label: "About", icon: User },
      { href: "/admin/media", label: "Media Library", icon: Image },
    ],
  },
  {
    group: "Engagement",
    items: [
      { href: "/admin/chat", label: "Chat Room", icon: MessagesSquare, badge: "chat" },
      { href: "/admin/inbox", label: "Inbox", icon: Inbox, badge: "inbox" },
      { href: "/admin/smart-talk", label: "Smart Talk", icon: Sparkles },
    ],
  },
  {
    group: "System",
    items: [
      { href: "/admin/integrations", label: "Integrations", icon: Plug },
      { href: "/admin/mcp", label: "MCP Server", icon: Bot, badge: "new" },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const findNav = (pathname: string) =>
  ADMIN_NAV.flatMap((g) => g.items.map((item) => ({ ...item, group: g.group }))).find((item) =>
    item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
