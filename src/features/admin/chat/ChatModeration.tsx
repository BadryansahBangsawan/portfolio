"use client";

import { Ban, Check, EyeOff, Filter, Pin, PinOff, Search, Send, ShieldOff, Trash2, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import {
  blockAction,
  chatSettingsAction,
  deleteAction,
  pinAction,
  replyAction,
  statusAction,
  unblockAction,
  userStatsAction,
} from "@/app/admin/(panel)/chat/actions";
import { confirmDialog } from "@/components/admin/confirm";
import { ListEditor } from "@/components/admin/ListEditor";
import { toastResult } from "@/components/admin/toast";
import { AdminButton, Badge, EmptyState, PageHeader, Panel, Switch, inputClass } from "@/components/admin/ui";
import { SmartTalkOrb } from "@/components/ui/SmartTalkOrb";
import { cn } from "@/lib/cn";
import type { AdminChatMessage, ChatFilter } from "@/server/admin/chat";

type Counts = { all: number; flagged: number; pinned: number; hidden: number; blocked: number };
type Block = { email: string; reason: string | null; createdAt: Date };
type Stats = { messages: number; firstSeen: Date | null; flagged: number; blocked: boolean };

const time = (d: Date) =>
  d.toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", timeZone: "Asia/Jayapura" });

export const ChatModeration = ({
  messages,
  counts,
  blocks,
  filter,
  query,
  settings,
}: {
  messages: AdminChatMessage[];
  counts: Counts;
  blocks: Block[];
  filter: ChatFilter | "blocked";
  query: string;
  settings: { roomOpen: boolean; wordFilter: string[]; botEnabled: boolean };
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState<string | null>(messages[0]?.id ?? null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [words, setWords] = useState(settings.wordFilter);
  const selected = messages.find((m) => m.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected || selected.isBot) return;
    let cancelled = false;
    userStatsAction(selected.email).then((res) => !cancelled && res.ok && setStats(res.data ?? null));
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const navigate = (next: Record<string, string | null>) => {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    startTransition(() => router.replace(`${pathname}?${sp}`));
  };
  const run = async (promise: Promise<{ ok: boolean; error?: string }>, message: string) => {
    if (toastResult(await promise, message)) router.refresh();
  };

  const tabs: { id: ChatFilter | "blocked"; label: string; n: number }[] = [
    { id: "all", label: "All", n: counts.all },
    { id: "flagged", label: "Flagged", n: counts.flagged },
    { id: "pinned", label: "Pinned", n: counts.pinned },
    { id: "hidden", label: "Hidden", n: counts.hidden },
    { id: "blocked", label: "Blocked users", n: counts.blocked },
  ];

  return (
    <>
      <PageHeader
        title="Chat Room"
        sub="Moderate the public chat: reply as author, pin, delete, or block users."
        actions={
          <>
            <span className="flex items-center gap-2.5 rounded-full border border-border bg-surface px-3.5 py-2">
              <Switch checked={settings.roomOpen} onChange={(v) => run(chatSettingsAction({ roomOpen: v }), v ? "Room opened" : "Room closed")} />
              <span className="text-[13px] font-semibold text-text">{settings.roomOpen ? "Room open" : "Room closed"}</span>
            </span>
            <AdminButton icon={<Filter />} onClick={() => setFilterOpen((o) => !o)}>
              Word filter
            </AdminButton>
          </>
        }
      />

      {filterOpen && (
        <Panel
          title="Word filter"
          sub="Messages containing any of these words or phrases are auto-flagged and hidden until you approve them."
          actions={
            <AdminButton variant="primary" onClick={() => run(chatSettingsAction({ wordFilter: words }), "Word filter saved")}>
              Save filter
            </AdminButton>
          }
        >
          <ListEditor items={words} onChange={setWords} placeholder="word or phrase" addLabel="Add word" />
          <Switch checked={settings.botEnabled} onChange={(v) => run(chatSettingsAction({ botEnabled: v }), v ? "@cs bot on" : "@cs bot off")} label="@cs bot" sub="Answer messages that start with @cs using Smart Talk" />
        </Panel>
      )}

      <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
        <div className="flex overflow-x-auto rounded-[10px] border border-border bg-surface p-[3px]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => navigate({ filter: t.id === "all" ? null : t.id })}
              className={cn("flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] whitespace-nowrap", filter === t.id ? "bg-surface-2 font-semibold text-text" : "text-text-2")}
            >
              {t.label} <span className="font-mono text-[11px] text-text-3">{t.n.toLocaleString()}</span>
            </button>
          ))}
        </div>
        {filter !== "blocked" && (
          <label className="flex items-center gap-2 rounded-[10px] border border-border bg-surface px-3 py-2 md:ml-auto md:w-72">
            <Search className="size-[15px] text-text-3" />
            <input
              defaultValue={query}
              placeholder="Search messages or users"
              onKeyDown={(e) => e.key === "Enter" && navigate({ q: e.currentTarget.value || null })}
              className="w-full bg-transparent text-[13px] text-text outline-none placeholder:text-text-3"
            />
          </label>
        )}
      </div>

      {filter === "blocked" ? (
        <Panel title="Blocked users" sub="Blocked accounts can read but not post; they were signed out when blocked.">
          {blocks.length === 0 && <p className="text-[13px] text-text-3">Nobody is blocked.</p>}
          {blocks.map((b) => (
            <div key={b.email} className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
              <div>
                <p className="text-[14px] text-text">{b.email}</p>
                <p className="font-mono text-[11px] text-text-3">since {b.createdAt.toLocaleDateString("en-GB")}</p>
              </div>
              <AdminButton size="sm" icon={<ShieldOff />} onClick={() => run(unblockAction(b.email), "User unblocked")}>
                Unblock
              </AdminButton>
            </div>
          ))}
        </Panel>
      ) : messages.length === 0 ? (
        <EmptyState title="No messages here">{filter === "flagged" ? "Nothing waiting for review." : "Try another filter."}</EmptyState>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex flex-col overflow-hidden rounded-[16px] border border-border bg-surface">
            {messages.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedId(m.id);
                  setStats(null);
                }}
                className={cn("flex items-start gap-3 border-b border-border px-4 py-3.5 text-left last:border-0", selected?.id === m.id ? "bg-surface-2" : "hover:bg-surface-2/50")}
              >
                {m.isBot ? (
                  <SmartTalkOrb size={36} />
                ) : (
                  <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-[13px] font-semibold text-text">
                    {/* eslint-disable-next-line @next/next/no-img-element -- avatar */}
                    {m.image ? <img src={m.image} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /> : m.name.charAt(0)}
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-text">{m.name}</span>
                    <span className="truncate font-mono text-[11px] text-text-3">{m.isBot ? "bot" : m.email}</span>
                    {m.isAuthor && <Badge tone="accent">Author</Badge>}
                    {m.replied && <Badge tone="green">Replied</Badge>}
                    {m.status === "flagged" && <Badge tone="red">Flagged · {m.flagReason ?? "review"}</Badge>}
                    {m.status === "hidden" && <Badge>Hidden</Badge>}
                    {m.isPinned && <Badge tone="amber">Pinned</Badge>}
                  </span>
                  <span className="line-clamp-2 text-[13px] text-text-2">{m.message}</span>
                </span>
                <span className="shrink-0 font-mono text-[11px] text-text-3">{time(m.createdAt)}</span>
              </button>
            ))}
          </div>

          {selected && (
            <aside className="flex h-fit flex-col gap-4 rounded-[16px] border border-border bg-surface p-5 xl:sticky xl:top-[84px]">
              <div>
                <p className="text-[15px] font-semibold text-text">{selected.name}</p>
                <p className="font-mono text-[11px] text-text-3">{selected.isBot ? "CS bot" : `${selected.email} · Google`}</p>
              </div>
              {stats && (
                <dl className="grid grid-cols-3 gap-2 text-center">
                  {[
                    ["Messages", stats.messages],
                    ["First seen", stats.firstSeen ? stats.firstSeen.toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "—"],
                    ["Flagged", stats.flagged],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="rounded-[10px] bg-bg p-2.5">
                      <dd className="text-[15px] font-semibold text-text">{v}</dd>
                      <dt className="font-mono text-[10px] text-text-3">{k}</dt>
                    </div>
                  ))}
                </dl>
              )}
              <div className="flex flex-col gap-2 rounded-[12px] border border-border bg-bg p-3">
                <p className="font-mono text-[10px] tracking-[1px] text-text-3 uppercase">Replying to</p>
                <p className="text-[13px] text-text-2">{selected.message}</p>
              </div>
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Reply as Badryansah…"
                className={cn(inputClass, "min-h-[90px] resize-y")}
              />
              <div className="flex items-center justify-between">
                <Badge tone="accent">Author</Badge>
                <AdminButton
                  variant="primary"
                  loading={sending}
                  icon={<Send />}
                  disabled={!reply.trim()}
                  onClick={async () => {
                    setSending(true);
                    await run(replyAction(reply.trim(), selected.id), "Reply posted");
                    setSending(false);
                    setReply("");
                  }}
                >
                  Send
                </AdminButton>
              </div>
              <div className="flex flex-col gap-1 border-t border-border pt-3">
                {selected.status !== "visible" && (
                  <button type="button" onClick={() => run(statusAction(selected.id, "visible"), "Message approved")} className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] text-[#22C55E] hover:bg-surface-2">
                    <Check className="size-4" /> Approve &amp; show
                  </button>
                )}
                {selected.status === "visible" && (
                  <button type="button" onClick={() => run(pinAction(selected.id, !selected.isPinned), selected.isPinned ? "Unpinned" : "Pinned to the top")} className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] text-text hover:bg-surface-2">
                    {selected.isPinned ? <PinOff className="size-4 text-text-2" /> : <Pin className="size-4 text-text-2" />} {selected.isPinned ? "Unpin message" : "Pin this message"}
                  </button>
                )}
                {selected.status === "visible" && (
                  <button type="button" onClick={() => run(statusAction(selected.id, "hidden"), "Message hidden")} className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] text-text hover:bg-surface-2">
                    <EyeOff className="size-4 text-text-2" /> Hide message
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => (await confirmDialog({ title: "Delete this message?", body: "It disappears for everyone immediately." })) && run(deleteAction(selected.id), "Message deleted")}
                  className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] text-[#EF4444] hover:bg-[#EF44441a]"
                >
                  <Trash2 className="size-4" /> Delete message
                </button>
                {!selected.isBot && !selected.isAuthor && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (stats?.blocked) return run(unblockAction(selected.email), "User unblocked");
                      const ok = await confirmDialog({
                        title: `Block ${selected.name}?`,
                        body: "They will be signed out and can no longer post. All their visible messages will be hidden too.",
                        confirm: "Block user",
                      });
                      if (ok) await run(blockAction(selected.email, true), "User blocked");
                    }}
                    className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] text-[#EF4444] hover:bg-[#EF44441a]"
                  >
                    {stats?.blocked ? <X className="size-4" /> : <Ban className="size-4" />} {stats?.blocked ? "Unblock user" : "Block user from chat"}
                  </button>
                )}
              </div>
            </aside>
          )}
        </div>
      )}
    </>
  );
};
