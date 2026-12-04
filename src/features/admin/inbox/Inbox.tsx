"use client";

import { Archive, ArchiveRestore, Download, Mail, MailOpen, Search, Send, Trash2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { inboxDeleteAction, inboxReplyAction, inboxStatusAction, openThread } from "@/app/admin/(panel)/inbox/actions";
import { confirmDialog } from "@/components/admin/confirm";
import { toast, toastResult } from "@/components/admin/toast";
import { AdminButton, EmptyState, PageHeader, inputClass } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import type { InboxFilter, InboxMessage } from "@/server/admin/inbox";

type Thread = { message: InboxMessage; replies: { id: number; body: string; sentBy: string; createdAt: Date }[] };

const QUICK = [
  { label: "Thanks, I'll reply soon", text: "Thanks for reaching out! I've got your message and will reply properly within a day or two." },
  {
    label: "Share availability",
    text: "Thanks for getting in touch! I'm currently available for freelance work and remote roles. Could you share a few details about the scope, timeline and budget so I can give you a proper estimate?",
  },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");

const ago = (d: Date) => {
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m`;
  if (s < 86_400) return `${Math.round(s / 3600)}h`;
  return `${Math.round(s / 86_400)}d`;
};

export const Inbox = ({
  messages,
  counts,
  filter,
  query,
  initialId,
  owner,
}: {
  messages: InboxMessage[];
  counts: { unread: number; all: number; archived: number };
  filter: InboxFilter;
  query: string;
  initialId: number | null;
  owner: string;
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState<number | null>(initialId ?? messages[0]?.id ?? null);
  const [thread, setThread] = useState<Thread | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    openThread(selectedId).then((res) => {
      if (!cancelled && res.ok) setThread(res.data ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const navigate = (next: Record<string, string | null>) => {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    startTransition(() => router.replace(`${pathname}?${sp}`));
  };

  const status = async (s: "unread" | "archived" | "read") => {
    if (!thread) return;
    if (toastResult(await inboxStatusAction([thread.message.id], s), s === "archived" ? "Archived" : s === "unread" ? "Marked unread" : "Moved to inbox")) {
      setSelectedId(null);
      setThread(null);
      router.refresh();
    }
  };

  const send = async () => {
    if (!thread || !reply.trim()) return;
    setSending(true);
    const res = await inboxReplyAction(thread.message.id, reply);
    setSending(false);
    if (!res.ok) return toast(res.error, "error");
    toast(`Reply sent to ${thread.message.email}`);
    setThread({ ...thread, replies: [...thread.replies, res.data!] });
    setReply("");
    router.refresh();
  };

  const tabs: { id: InboxFilter; label: string; n?: number }[] = [
    { id: "unread", label: "Unread", n: counts.unread },
    { id: "all", label: "All", n: counts.all },
    { id: "archived", label: "Archived", n: counts.archived },
  ];
  const m = thread?.message;

  return (
    <>
      <PageHeader
        title="Inbox"
        sub="Messages from the contact form — also forwarded to your email."
        actions={
          <a href="/api/admin/inbox/export" download className="flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-[14px] font-semibold text-text hover:bg-surface-2">
            <Download className="size-4 text-text-2" /> Export CSV
          </a>
        }
      />
      <div className="grid min-h-[560px] gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <div className="flex rounded-[10px] border border-border bg-surface p-[3px]">
            {tabs.map((t) => (
              <button key={t.id} type="button" onClick={() => navigate({ filter: t.id === "unread" ? null : t.id })} className={cn("flex-1 rounded-[8px] px-3 py-1.5 text-[13px]", filter === t.id ? "bg-surface-2 font-semibold text-text" : "text-text-2")}>
                {t.label} {t.n !== undefined && <span className="font-mono text-[11px] text-text-3">{t.n}</span>}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 rounded-[10px] border border-border bg-surface px-3 py-2">
            <Search className="size-[15px] text-text-3" />
            <input defaultValue={query} placeholder="Search messages" onKeyDown={(e) => e.key === "Enter" && navigate({ q: e.currentTarget.value || null })} className="w-full bg-transparent text-[13px] text-text outline-none placeholder:text-text-3" />
          </label>
          {messages.length === 0 ? (
            <EmptyState icon={<Mail />} title={filter === "unread" ? "Inbox zero 🎉" : "No messages"} />
          ) : (
            <div className="flex flex-col overflow-hidden rounded-[16px] border border-border bg-surface">
              {messages.map((x) => (
                <button key={x.id} type="button" onClick={() => setSelectedId(x.id)} className={cn("flex gap-3 border-b border-border px-4 py-3.5 text-left last:border-0", selectedId === x.id ? "bg-surface-2" : "hover:bg-surface-2/50")}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft font-mono text-[12px] text-accent">{initials(x.name)}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-[13px] text-text", x.status === "unread" && "font-semibold")}>{x.name}</span>
                      <span className="shrink-0 font-mono text-[11px] text-text-3">{ago(x.createdAt)}</span>
                    </span>
                    <span className={cn("truncate text-[13px]", x.status === "unread" ? "text-text" : "text-text-2")}>{x.subject}</span>
                    <span className="truncate text-[12px] text-text-3">{x.message}</span>
                  </span>
                  {x.status === "unread" && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <section className="flex flex-col rounded-[16px] border border-border bg-surface">
          {!m ? (
            <p className="m-auto p-10 text-[13px] text-text-3">Select a message to read it.</p>
          ) : (
            <>
              <header className="flex flex-col gap-4 border-b border-border p-5 md:flex-row md:items-start md:justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-full bg-accent-soft font-mono text-[13px] text-accent">{initials(m.name)}</span>
                  <div>
                    <h2 className="text-[17px] font-semibold text-text">{m.subject}</h2>
                    <p className="text-[13px] text-text-2">
                      {m.name} · <a href={`mailto:${m.email}`} className="hover:text-accent">{m.email}</a>
                    </p>
                    <p className="font-mono text-[11px] text-text-3">{m.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jayapura" })} WIT</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <AdminButton size="sm" icon={<MailOpen />} onClick={() => status("unread")}>Unread</AdminButton>
                  {m.status === "archived" ? (
                    <AdminButton size="sm" icon={<ArchiveRestore />} onClick={() => status("read")}>Restore</AdminButton>
                  ) : (
                    <AdminButton size="sm" icon={<Archive />} onClick={() => status("archived")}>Archive</AdminButton>
                  )}
                  <AdminButton
                    size="sm"
                    variant="danger"
                    icon={<Trash2 />}
                    aria-label="Delete"
                    onClick={async () => {
                      if (!(await confirmDialog({ title: "Delete this message?" }))) return;
                      if (toastResult(await inboxDeleteAction(m.id), "Message deleted")) {
                        setSelectedId(null);
                        setThread(null);
                        router.refresh();
                      }
                    }}
                  />
                </div>
              </header>
              <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
                <p className="text-[15px] leading-[1.65] whitespace-pre-wrap text-text">{m.message}</p>
                {thread.replies.map((r) => (
                  <div key={r.id} className="ml-8 rounded-[14px] rounded-tr-[4px] border border-accent/30 bg-accent-soft p-4">
                    <p className="mb-1.5 font-mono text-[11px] text-text-3">You replied · {r.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jayapura" })}</p>
                    <p className="text-[14px] leading-[1.6] whitespace-pre-wrap text-text">{r.body}</p>
                  </div>
                ))}
              </div>
              <footer className="flex flex-col gap-3 border-t border-border p-5">
                <div className="flex flex-wrap gap-2">
                  {QUICK.map((q) => (
                    <button key={q.label} type="button" onClick={() => setReply(q.text)} className="rounded-full border border-border px-3 py-1.5 text-[12px] text-text-2 hover:text-text">
                      {q.label}
                    </button>
                  ))}
                </div>
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && send()}
                  placeholder={`Reply to ${m.name.split(" ")[0]}… (replies come back to ${owner})`}
                  className={cn(inputClass, "min-h-[110px] resize-y")}
                />
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-text-3">⌘↵ to send</span>
                  <AdminButton variant="primary" loading={sending} disabled={!reply.trim()} icon={<Send />} onClick={send}>
                    Send reply
                  </AdminButton>
                </div>
              </footer>
            </>
          )}
        </section>
      </div>
    </>
  );
};
