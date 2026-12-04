"use client";

import { Bell, ExternalLink, LogOut, Menu, Moon, Search, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import BrandMark from "@/components/brand/BrandMark";
import { useTheme } from "@/components/site/theme";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import type { AdminCounts } from "@/server/admin/counts";

import { ConfirmHost } from "./confirm";
import { ADMIN_NAV, findNav } from "./nav";
import { Toaster } from "./toast";

export type AdminUser = { name: string; email: string; image: string | null; role: "Owner" | "Admin" };

const Sidebar = ({ counts, user, onNavigate }: { counts: AdminCounts; user: AdminUser; onNavigate?: () => void }) => {
  const pathname = usePathname();
  const router = useRouter();
  const active = findNav(pathname)?.href;

  return (
    <div className="flex h-full flex-col gap-6 px-3.5 py-5">
      <Link href="/admin" onClick={onNavigate} className="flex items-center gap-2.5 px-1.5">
        <BrandMark size={36} className="text-text" />
        <span className="flex flex-col">
          <span className="text-[14px] font-semibold text-text">Portfolio Admin</span>
          <span className="font-mono text-[10px] text-text-3">badryansahbangsawan.my.id</span>
        </span>
      </Link>
      <nav className="flex flex-1 flex-col gap-[18px] overflow-y-auto">
        {ADMIN_NAV.map((g) => (
          <div key={g.group ?? "main"} className="flex flex-col gap-1">
            {g.group && <p className="px-2.5 pb-1 font-mono text-[10px] tracking-[1.2px] text-text-3 uppercase">{g.group}</p>}
            {g.items.map((item) => {
              const on = item.href === active;
              const Icon = item.icon;
              const n = item.badge && item.badge !== "new" ? counts[item.badge] : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-[14px] transition-colors",
                    on ? "bg-surface-2 font-semibold text-text" : "text-text-2 hover:bg-surface-2/60 hover:text-text",
                  )}
                >
                  <Icon className={cn("size-[17px]", on ? "text-accent" : "text-text-2")} />
                  <span className="flex-1">{item.label}</span>
                  {item.badge === "new" ? (
                    <span className="rounded-full bg-accent-soft px-[7px] py-px font-mono text-[9px] text-accent">NEW</span>
                  ) : n > 0 ? (
                    <span className="rounded-full bg-surface-2 px-[7px] py-px font-mono text-[10px] text-text-2">{n}</span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="flex flex-col gap-2.5">
        <a href="/" target="_blank" className="flex h-9 items-center gap-2.5 rounded-[10px] border border-border px-2.5 text-[13px] text-text-2 hover:text-text">
          <ExternalLink className="size-4" /> View live site
        </a>
        <div className="flex items-center gap-2.5 px-1.5 py-2">
          <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-accent font-display text-[14px] font-bold text-on-accent">
            {user.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- Google avatar
              <img src={user.image} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
            ) : (
              user.name.charAt(0)
            )}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[13px] font-semibold text-text">{user.name}</span>
            <span className="font-mono text-[10px] text-text-3">{user.role} · Google</span>
          </span>
          <button
            type="button"
            aria-label="Sign out"
            onClick={() =>
              authClient.signOut().then(() => {
                router.push("/admin/sign-in");
                router.refresh();
              })
            }
            className="text-text-3 hover:text-text"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

/** ⌘K jump list for admin pages and quick actions. */
const Palette = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const items = useMemo(() => {
    const all = [
      ...ADMIN_NAV.flatMap((g) => g.items.map((i) => ({ label: i.label, hint: i.href, href: i.href }))),
      { label: "New project", hint: "action", href: "/admin/projects/new" },
      { label: "Generate MCP token", hint: "action", href: "/admin/mcp#new-token" },
    ];
    const q = query.trim().toLowerCase();
    return q ? all.filter((i) => i.label.toLowerCase().includes(q)) : all;
  }, [query]);

  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 0);
  }, [open]);

  if (!open) return null;
  const go = (href: string) => {
    onClose();
    setQuery("");
    router.push(href);
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/60 px-4 pt-[14vh] backdrop-blur-[4px]" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-[520px] overflow-hidden rounded-[16px] border border-border bg-surface shadow-[0_24px_64px_#00000080]">
        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search className="size-4 text-text-3" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") setIndex((i) => Math.min(i + 1, items.length - 1));
              if (e.key === "ArrowUp") setIndex((i) => Math.max(i - 1, 0));
              if (e.key === "Enter" && items[index]) go(items[index].href);
            }}
            placeholder="Jump to a page or action…"
            className="h-12 flex-1 bg-transparent text-[14px] text-text outline-none placeholder:text-text-3"
          />
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-1.5">
          {items.map((item, i) => (
            <li key={item.href}>
              <button
                type="button"
                onPointerMove={() => setIndex(i)}
                onClick={() => go(item.href)}
                className={cn("flex w-full items-center justify-between rounded-[10px] px-3 py-2.5 text-left text-[14px]", i === index ? "bg-surface-2 text-text" : "text-text-2")}
              >
                {item.label}
                <span className="font-mono text-[11px] text-text-3">{item.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export const AdminShell = ({ counts, user, children }: { counts: AdminCounts; user: AdminUser; children: ReactNode }) => {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [bell, setBell] = useState(false);
  const nav = findNav(pathname);
  const alerts = counts.inbox + counts.chat;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const crumbs = ["Admin", ...(nav?.group ? [nav.group] : []), ...(nav && nav.href !== "/admin" ? [nav.label] : ["Overview"])];
  const iconBox = "relative grid size-9 place-items-center rounded-[10px] border border-border bg-surface text-text-2 hover:text-text";

  return (
    <div className="flex min-h-dvh bg-bg">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-border bg-surface lg:block">
        <Sidebar counts={counts} user={user} />
      </aside>
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-border bg-surface">
            <button type="button" aria-label="Close menu" onClick={() => setDrawer(false)} className="absolute top-5 right-4 text-text-3">
              <X className="size-5" />
            </button>
            <Sidebar counts={counts} user={user} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur-md lg:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" aria-label="Open menu" onClick={() => setDrawer(true)} className="text-text-2 lg:hidden">
              <Menu className="size-5" />
            </button>
            <p className="truncate font-mono text-[12px] text-text-3">{crumbs.join("  /  ")}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPalette(true)}
              className="hidden w-[300px] items-center gap-2.5 rounded-[10px] border border-border bg-surface py-2 pr-2.5 pl-3.5 text-left md:flex"
            >
              <Search className="size-[15px] text-text-3" />
              <span className="flex-1 text-[13px] text-text-3">Search content, messages…</span>
              <kbd className="rounded-[5px] bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-text-2">⌘K</kbd>
            </button>
            <div className="relative">
              <button type="button" aria-label="Notifications" onClick={() => setBell((b) => !b)} className={iconBox}>
                <Bell className="size-4" />
                {alerts > 0 && <span className="absolute top-2 right-2 size-[7px] rounded-full bg-accent" />}
              </button>
              {bell && (
                <div className="absolute top-11 right-0 z-40 w-64 rounded-[14px] border border-border bg-surface p-1.5 shadow-[0_16px_40px_#00000066]">
                  {alerts === 0 && <p className="px-3 py-3 text-[13px] text-text-3">You&apos;re all caught up.</p>}
                  {counts.inbox > 0 && (
                    <Link href="/admin/inbox" onClick={() => setBell(false)} className="block rounded-[10px] px-3 py-2.5 text-[13px] text-text hover:bg-surface-2">
                      {counts.inbox} unread contact {counts.inbox === 1 ? "message" : "messages"}
                    </Link>
                  )}
                  {counts.chat > 0 && (
                    <Link href="/admin/chat?filter=flagged" onClick={() => setBell(false)} className="block rounded-[10px] px-3 py-2.5 text-[13px] text-text hover:bg-surface-2">
                      {counts.chat} flagged chat {counts.chat === 1 ? "message" : "messages"}
                    </Link>
                  )}
                </div>
              )}
            </div>
            <button type="button" aria-label="Toggle theme" onClick={toggle} className={iconBox}>
              {theme === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </button>
          </div>
        </header>
        <main className="flex flex-1 flex-col gap-5 p-4 lg:p-7">{children}</main>
      </div>
      <Palette open={palette} onClose={() => setPalette(false)} />
      <Toaster />
      <ConfirmHost />
    </div>
  );
};
