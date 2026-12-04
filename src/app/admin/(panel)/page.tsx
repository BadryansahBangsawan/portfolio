import {
  Activity,
  Eye,
  EyeOff,
  FolderGit2,
  Inbox,
  Mail,
  MessageCircle,
  MessagesSquare,
  Music,
  PenLine,
  Plus,
  Sparkles,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { TrafficChart } from "@/features/admin/overview/TrafficChart";
import { cn } from "@/lib/cn";
import { getOverview, type Attention } from "@/server/admin/overview";
import { requireAdminPage } from "@/server/auth/session";

export const metadata: Metadata = { title: "Overview" };

const RANGES = [7, 14, 30] as const;

const greeting = () => {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jayapura" }).format(new Date()));
  return hour < 11 ? "Good morning" : hour < 15 ? "Good afternoon" : hour < 19 ? "Good evening" : "Good night";
};

const ago = (date: Date) => {
  const s = Math.round((Date.now() - date.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  if (s < 172_800) return "Yesterday";
  return `${Math.round(s / 86_400)} days ago`;
};

const ACTIVITY_ICON: [RegExp, LucideIcon][] = [
  [/upload/i, Upload],
  [/hid|hidden/i, EyeOff],
  [/chat/i, MessageCircle],
  [/contact|inbox|repl/i, Mail],
  [/project|updat|creat|edit/i, PenLine],
];

const ATTENTION_ICON: Record<Attention["kind"], LucideIcon> = { github: FolderGit2, inbox: Inbox, chat: MessagesSquare, spotify: Music, story: PenLine };

const Kpi = ({ icon: Icon, label, value, note, tone }: { icon: LucideIcon; label: string; value: ReactNode; note?: ReactNode; tone?: "green" | "red" | "accent" }) => (
  <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-surface p-[18px]">
    <p className="flex items-center gap-2 text-[12px] text-text-2">
      <Icon className="size-[15px] text-text-3" /> {label}
    </p>
    <p className="flex items-end gap-2">
      <span className="font-display text-[28px] leading-none font-semibold text-text">{value}</span>
      {note && (
        <span className={cn("pb-0.5 font-mono text-[11px]", tone === "green" ? "text-[#22C55E]" : tone === "red" ? "text-[#EF4444]" : "text-accent")}>
          {note}
        </span>
      )}
    </p>
  </div>
);

const pct = (d: number | null) => (d === null ? undefined : `${d >= 0 ? "+" : ""}${d}%`);

export default async function AdminOverviewPage({ searchParams }: PageProps<"/admin">) {
  const user = await requireAdminPage();
  const { range: rangeParam } = await searchParams;
  const range = (RANGES.find((r) => String(r) === rangeParam) ?? 14) as (typeof RANGES)[number];
  const data = await getOverview(range);
  const { kpis } = data;

  return (
    <>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-[30px] font-semibold tracking-[-0.6px] text-text">
            {greeting()}, {user.name.split(" ")[0]}
          </h1>
          <p className="text-[14px] text-text-2">Here&apos;s what&apos;s happening on your portfolio this week.</p>
        </div>
        <div className="flex gap-2.5">
          <Link href="/admin/home" className="flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-[14px] font-semibold text-text hover:bg-surface-2">
            <PenLine className="size-4 text-text-2" /> Edit Home
          </Link>
          <Link href="/admin/projects/new" className="flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-[14px] font-semibold text-on-accent hover:brightness-110">
            New project <Plus className="size-4" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi icon={Users} label="Visitors · 7d" value={kpis.visitors?.value.toLocaleString() ?? "—"} note={pct(kpis.visitors?.delta ?? null)} tone={(kpis.visitors?.delta ?? 0) < 0 ? "red" : "green"} />
        <Kpi icon={Eye} label="Page views · 7d" value={kpis.pageViews?.value.toLocaleString() ?? "—"} note={pct(kpis.pageViews?.delta ?? null)} tone={(kpis.pageViews?.delta ?? 0) < 0 ? "red" : "green"} />
        <Kpi icon={MessagesSquare} label="Chat messages" value={kpis.chat.value.toLocaleString()} note={kpis.chat.flagged ? `${kpis.chat.flagged} flagged` : undefined} />
        <Kpi icon={Sparkles} label="Smart Talk · 30d" value={kpis.smartTalk.value.toLocaleString()} note={pct(kpis.smartTalk.delta)} tone={(kpis.smartTalk.delta ?? 0) < 0 ? "red" : "green"} />
        <Kpi icon={Inbox} label="Inbox" value={kpis.inbox.value} note={kpis.inbox.value ? "unread" : undefined} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="flex flex-col gap-[18px] rounded-[16px] border border-border bg-surface p-5">
          <header className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-[3px]">
              <h2 className="text-[15px] font-semibold text-text">Traffic</h2>
              <p className="text-[12px] text-text-3">Page views per day · Cloudflare Web Analytics</p>
            </div>
            <nav className="flex rounded-[9px] border border-border bg-bg p-[3px]">
              {RANGES.map((r) => (
                <Link
                  key={r}
                  href={`/admin?range=${r}`}
                  scroll={false}
                  className={cn("rounded-[7px] px-2.5 py-1 font-mono text-[11px]", r === range ? "bg-surface-2 text-text" : "text-text-3 hover:text-text-2")}
                >
                  {r}D
                </Link>
              ))}
            </nav>
          </header>
          {data.traffic ? (
            <TrafficChart days={data.traffic} />
          ) : (
            <div className="grid h-[200px] place-items-center rounded-[12px] border border-dashed border-border text-center">
              <p className="max-w-[360px] text-[13px] text-text-3">
                Connect Cloudflare Web Analytics to see traffic. Add <code className="font-mono text-text-2">CF_ANALYTICS_TOKEN</code> and the site tag in{" "}
                <Link href="/admin/integrations" className="text-accent">Integrations</Link>.
              </p>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-1 rounded-[16px] border border-border bg-surface p-5">
          <h2 className="pb-1 text-[15px] font-semibold text-text">Needs attention</h2>
          {data.attention.length === 0 && <p className="py-4 text-[13px] text-text-3">Nothing needs you right now. 🎉</p>}
          {data.attention.map((a) => {
            const Icon = ATTENTION_ICON[a.kind];
            return (
              <Link key={a.kind} href={a.href} className="group flex items-center gap-3 border-b border-border py-3 last:border-0">
                <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-surface-2 text-text-2">
                  <Icon className="size-4" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[13px] font-medium text-text">{a.title}</span>
                  <span className="truncate text-[11px] text-text-3">{a.sub}</span>
                </span>
                <span className="text-[12px] font-semibold text-text-2 group-hover:text-accent">{a.action}</span>
              </Link>
            );
          })}
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="flex flex-col gap-1 rounded-[16px] border border-border bg-surface p-5">
          <h2 className="pb-1 text-[15px] font-semibold text-text">Recent activity</h2>
          {data.activity.length === 0 && <p className="py-4 text-[13px] text-text-3">No activity yet.</p>}
          {data.activity.map((a) => {
            const Icon = ACTIVITY_ICON.find(([re]) => re.test(a.action))?.[1] ?? Activity;
            return (
              <div key={a.id} className="flex items-center gap-3 border-b border-border py-[11px] last:border-0">
                <Icon className="size-[15px] shrink-0 text-text-3" />
                <p className="min-w-0 flex-1 truncate text-[13px] text-text">
                  <span className="text-text-2">{a.actor}</span> · {a.action}
                  {a.target && <span className="text-text-2"> “{a.target}”</span>}
                </p>
                <span className="shrink-0 font-mono text-[11px] text-text-3">{ago(a.createdAt)}</span>
              </div>
            );
          })}
        </section>

        <section className="flex flex-col gap-1 rounded-[16px] border border-border bg-surface p-5">
          <h2 className="pb-1 text-[15px] font-semibold text-text">Content</h2>
          {[
            ["Projects", `${data.health.projects.visible} visible · ${data.health.projects.featured} featured`, "/admin/projects"],
            ["Story paragraphs", `EN ${data.health.story.en} · ID ${data.health.story.id}`, "/admin/about?tab=story"],
            ["Careers", `${data.health.careers} entries`, "/admin/about?tab=career"],
            ["Education", `${data.health.education} entries`, "/admin/about?tab=education"],
            ["Social links", `${data.health.social} active`, "/admin/settings#social"],
          ].map(([label, value, href]) => (
            <Link key={label} href={href} className="flex items-center justify-between border-b border-border py-3 text-[13px] last:border-0 hover:text-accent">
              <span className="text-text-2">{label}</span>
              <span className="font-mono text-[12px] text-text">{value}</span>
            </Link>
          ))}
        </section>
      </div>
    </>
  );
}
