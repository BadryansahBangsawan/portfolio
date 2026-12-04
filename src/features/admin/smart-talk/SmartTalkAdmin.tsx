"use client";

import { Check, FileText, FolderKanban, Link2, MessageSquareText, Plus, Send, Sparkles, ThumbsDown, ThumbsUp, User, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { playgroundAction, publishSmartTalk } from "@/app/admin/(panel)/smart-talk/actions";
import { toast } from "@/components/admin/toast";
import { AdminButton, Field, PageHeader, Panel, Switch, inputClass } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import type { Settings } from "@/server/settings";

type SmartTalk = Settings<"smartTalk">;
type Log = { id: number; question: string; answer: string | null; latencyMs: number | null; feedback: number | null; source: string; createdAt: Date };

const LENGTHS = [
  { words: 60, label: "Brief (≈60 words)" },
  { words: 120, label: "Concise (≈120 words)" },
  { words: 250, label: "Detailed (≈250 words)" },
];

export const SmartTalkAdmin = ({
  initial,
  stats,
  knowledge,
  logs,
}: {
  initial: SmartTalk;
  stats: { chats: number; avgResponseMs: number | null; helpful: number | null; unanswered: number };
  knowledge: { projects: number; about: number; links: number; resume: string | null };
  logs: Log[];
}) => {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<{ q: string; a: string; ms?: number; error?: boolean }[]>([]);
  const [asking, setAsking] = useState(false);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const set = <K extends keyof SmartTalk>(k: K, v: SmartTalk[K]) => setS((x) => ({ ...x, [k]: v }));

  const ask = async () => {
    const q = question.trim();
    if (!q) return;
    setAsking(true);
    setQuestion("");
    const res = await playgroundAction(q, s);
    setAsking(false);
    setTurns((t) => [...t, res.ok ? { q, a: res.data!.answer, ms: res.data!.latencyMs } : { q, a: res.error, error: true }]);
  };

  const kpi = (label: string, value: string, icon: React.ReactNode) => (
    <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-surface p-[18px]">
      <p className="flex items-center gap-2 text-[12px] text-text-2 [&_svg]:size-[15px] [&_svg]:text-text-3">
        {icon} {label}
      </p>
      <p className="font-display text-[28px] leading-none font-semibold text-text">{value}</p>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Smart Talk"
        sub="Control what the AI knows, how it answers, and review conversations."
        status={dirty ? <><span className="size-[7px] rounded-full bg-[#F59E0B]" />Unpublished changes</> : undefined}
        actions={
          <>
            <AdminButton icon={<MessageSquareText />} onClick={() => setShowLogs((v) => !v)}>
              Conversation logs
            </AdminButton>
            <AdminButton
              variant="primary"
              loading={saving}
              disabled={!dirty}
              onClick={async () => {
                setSaving(true);
                const res = await publishSmartTalk(s);
                setSaving(false);
                if (!res.ok) return toast(res.error, "error");
                toast("Smart Talk published");
                router.refresh();
              }}
            >
              Publish changes <Check />
            </AdminButton>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpi("Chats · 30d", stats.chats.toLocaleString(), <Sparkles />)}
        {kpi("Avg. response", stats.avgResponseMs ? `${(stats.avgResponseMs / 1000).toFixed(1)}s` : "—", <Send />)}
        {kpi("Helpful 👍", stats.helpful === null ? "—" : `${stats.helpful}%`, <ThumbsUp />)}
        {kpi("Unanswered", String(stats.unanswered), <ThumbsDown />)}
      </div>

      {showLogs && (
        <Panel title="Conversation logs" sub="Latest 50 questions — no names or emails are stored">
          <div className="flex flex-col">
            {logs.length === 0 && <p className="text-[13px] text-text-3">No conversations yet.</p>}
            {logs.map((l) => (
              <div key={l.id} className="flex flex-col gap-1.5 border-b border-border py-3 last:border-0">
                <p className="flex items-center gap-2 font-mono text-[11px] text-text-3">
                  {l.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jayapura" })} · {l.source}
                  {l.latencyMs && ` · ${(l.latencyMs / 1000).toFixed(1)}s`}
                  {l.feedback === 1 && <ThumbsUp className="size-3 text-[#22C55E]" />}
                  {l.feedback === -1 && <ThumbsDown className="size-3 text-[#EF4444]" />}
                </p>
                <p className="text-[13px] font-medium text-text">{l.question}</p>
                <p className={cn("line-clamp-3 text-[13px]", l.answer ? "text-text-2" : "text-[#EF4444]")}>{l.answer ?? "No answer (gateway error or stopped)"}</p>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Personality & rules" sub="System prompt sent with every conversation">
            <textarea className={cn(inputClass, "min-h-[150px] resize-y font-mono text-[12px] leading-[1.7]")} value={s.systemPrompt} onChange={(e) => set("systemPrompt", e.target.value)} />
            <Switch checked={s.enabled} onChange={(v) => set("enabled", v)} label="Smart Talk enabled" sub="Turn off to show a friendly 'resting' message" />
          </Panel>

          <Panel title="Knowledge sources" sub="Synced automatically from your content on every question">
            {[
              { icon: FolderKanban, label: "Projects", sub: `${knowledge.projects} published items` },
              { icon: User, label: "About — story, career, education", sub: `${knowledge.about} items` },
              { icon: Link2, label: "Contact & social links", sub: `${knowledge.links} links` },
              { icon: FileText, label: "Resume", sub: knowledge.resume ?? "No resume link set" },
            ].map((k) => (
              <div key={k.label} className="flex items-center gap-3 border-b border-border py-2.5 last:border-0">
                <span className="grid size-8 place-items-center rounded-[10px] bg-surface-2 text-text-2">
                  <k.icon className="size-4" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[13px] text-text">{k.label}</span>
                  <span className="truncate font-mono text-[11px] text-text-3">{k.sub}</span>
                </span>
                <Check className="size-4 text-[#22C55E]" />
              </div>
            ))}
          </Panel>

          <Panel
            title="Custom answers (FAQ)"
            sub="Pinned Q&A the AI should always use"
            actions={
              <AdminButton size="sm" icon={<Plus />} onClick={() => set("faq", [...s.faq, { q: "", a: "" }])}>
                Add answer
              </AdminButton>
            }
          >
            {s.faq.map((f, i) => (
              <div key={i} className="flex gap-2 rounded-[12px] border border-border bg-bg p-3">
                <div className="flex flex-1 flex-col gap-2">
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-accent">Q</span>
                    <input className={inputClass} value={f.q} onChange={(e) => set("faq", s.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} />
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-text-3">A</span>
                    <input className={inputClass} value={f.a} onChange={(e) => set("faq", s.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} />
                  </span>
                </div>
                <button type="button" aria-label="Remove" onClick={() => set("faq", s.faq.filter((_, j) => j !== i))} className="self-start text-text-3 hover:text-[#EF4444]">
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </Panel>
        </div>

        <div className="flex flex-col gap-4">
          <Panel title="Model">
            <Field label="Provider">
              <input className={inputClass} value="OmniRoute (OpenAI-compatible)" disabled />
            </Field>
            <Field label="Model" hint="empty = gateway default (auto-route)">
              <input className={inputClass} placeholder="AI-PORTOFOLIO" value={s.model} onChange={(e) => set("model", e.target.value)} />
            </Field>
            <Field label="Max reply length">
              <select className={inputClass} value={s.maxWords} onChange={(e) => set("maxWords", Number(e.target.value))}>
                {LENGTHS.map((l) => (
                  <option key={l.words} value={l.words}>
                    {l.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Creativity" hint={s.temperature.toFixed(1)}>
              <input type="range" min={0} max={1} step={0.1} value={s.temperature} onChange={(e) => set("temperature", Number(e.target.value))} className="accent-[var(--accent)]" />
            </Field>
            <p className="font-mono text-[11px] text-text-3">Reply language: mirrors the visitor (EN / ID)</p>
          </Panel>

          <Panel title="Playground" sub="Test unpublished changes before publishing">
            <div className="flex max-h-[360px] flex-col gap-3 overflow-y-auto">
              {turns.map((t, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <p className="ml-auto max-w-[85%] rounded-[14px] rounded-br-[4px] bg-surface-2 px-3 py-2 text-[13px] text-text">{t.q}</p>
                  <p className={cn("max-w-[90%] rounded-[14px] rounded-bl-[4px] border px-3 py-2 text-[13px] whitespace-pre-wrap", t.error ? "border-[#EF444466] text-[#EF4444]" : "border-border text-text-2")}>
                    {t.a}
                    {t.ms && <span className="mt-1 block font-mono text-[10px] text-text-3">{(t.ms / 1000).toFixed(1)}s</span>}
                  </p>
                </div>
              ))}
              {asking && <p className="font-mono text-[11px] text-text-3">Thinking…</p>}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void ask();
              }}
              className="flex gap-2"
            >
              <input className={inputClass} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask a test question…" />
              <AdminButton type="submit" variant="primary" size="sm" icon={<Send />} disabled={asking || !question.trim()} aria-label="Ask" />
            </form>
          </Panel>
        </div>
      </div>
    </>
  );
};
