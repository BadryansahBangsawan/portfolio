"use client";

import { BookOpen, Check, CheckCircle2, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { createTokenAction, revokeTokenAction, setMcpEnabled } from "@/app/admin/(panel)/mcp/actions";
import { confirmDialog } from "@/components/admin/confirm";
import { toast, toastResult } from "@/components/admin/toast";
import { AdminButton, Badge, Field, PageHeader, Panel, Switch, inputClass } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { MCP_PAGES, MCP_PRESETS, MCP_TOOLS, describePermissions, type McpLevel, type McpPermissions } from "@/lib/mcp";
import type { McpTokenRow, mcpStats } from "@/server/mcp/tokens";

type Token = Omit<McpTokenRow, "tokenHash">;
type Stats = Awaited<ReturnType<typeof mcpStats>>;
type Access = "read" | "custom" | "full";
type Expiry = 7 | 30 | 90 | 365 | null;

const MASK = "bbp_live_••••••••••••";
const DAY = 86_400_000;

const ago = (d: Date) => {
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  const days = Math.round(s / 86_400);
  return days === 1 ? "1 day ago" : `${days} days ago`;
};

const expires = (t: Token) => {
  if (t.revokedAt) return { text: "Revoked", tone: "text-[#EF4444]" };
  if (!t.expiresAt) return { text: "Never", tone: "text-text-2" };
  const days = Math.ceil((t.expiresAt.getTime() - Date.now()) / DAY);
  if (days <= 0) return { text: "Expired", tone: "text-[#EF4444]" };
  return { text: days === 1 ? "in 1 day" : `in ${days} days`, tone: days <= 7 ? "text-[#F59E0B]" : "text-text-2" };
};

const STATUS_TEXT: Record<number, string> = { 200: "OK", 201: "Created", 400: "invalid input", 403: "no permission", 404: "not found", 409: "conflict", 422: "rejected", 500: "error" };

const snippets = (url: string, token: string): Record<string, { hint: string; code: string }> => ({
  "Claude Code": {
    hint: "Run in your terminal",
    code: `$ claude mcp add --transport http portfolio \\\n    ${url} \\\n    --header "Authorization: Bearer ${token}"`,
  },
  Cursor: {
    hint: "~/.cursor/mcp.json",
    code: JSON.stringify({ mcpServers: { portfolio: { url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2),
  },
  "Claude Desktop": {
    hint: "Settings → Developer → Edit config (uses mcp-remote)",
    code: JSON.stringify(
      { mcpServers: { portfolio: { command: "npx", args: ["-y", "mcp-remote", url, "--header", "Authorization:${AUTH}"], env: { AUTH: `Bearer ${token}` } } } },
      null,
      2,
    ),
  },
  ChatGPT: {
    hint: "Settings → Apps & Connectors → Developer mode → Create",
    code: `Name:            Portfolio\nMCP server URL:  ${url}\nAuthentication:  Custom header\n  Authorization: Bearer ${token}`,
  },
  JSON: {
    hint: "Any client that speaks Streamable HTTP",
    code: JSON.stringify({ name: "portfolio", transport: "streamable-http", url, headers: { Authorization: `Bearer ${token}` } }, null, 2),
  },
});

const copy = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied`);
  } catch {
    toast("Copy failed — select the text instead", "error");
  }
};

const Stat = ({ value, label, tone }: { value: number; label: string; tone?: string }) => (
  <div className="flex flex-col gap-1">
    <span className={cn("font-display text-[24px] leading-none font-semibold tracking-[-0.5px] text-text", tone)}>{value}</span>
    <span className="font-mono text-[11px] text-text-3">{label}</span>
  </div>
);

export const McpAdmin = ({ url, enabled, stats, tokens }: { url: string; enabled: boolean; stats: Stats; tokens: Token[] }) => {
  const router = useRouter();
  const nameInput = useRef<HTMLInputElement>(null);
  const [on, setOn] = useState(enabled);
  const [client, setClient] = useState("Claude Code");
  const [name, setName] = useState("");
  const [expiry, setExpiry] = useState<Expiry>(30);
  const [access, setAccess] = useState<Access>("read");
  const [perms, setPerms] = useState<McpPermissions>(MCP_PRESETS.read);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<string | null>(null);

  const snippet = snippets(url, created ?? MASK)[client];
  const groups: { label: string; level: McpLevel }[] = [
    { label: "READ", level: "read" },
    { label: "WRITE", level: "write" },
    { label: "PUBLISH & DELETE", level: "delete" },
  ];

  const pickAccess = (a: Access) => {
    setAccess(a);
    if (a !== "custom") setPerms(MCP_PRESETS[a]());
  };

  const toggle = (page: (typeof MCP_PAGES)[number]["id"], level: McpLevel) => {
    setAccess("custom");
    setPerms((p) => {
      const next = { ...p[page], [level]: !p[page][level] };
      // Writing or deleting implies reading.
      if (level !== "read" && next[level]) next.read = true;
      if (level === "read" && !next.read) Object.assign(next, { write: false, delete: false });
      return { ...p, [page]: next };
    });
  };

  const generate = async () => {
    if (name.trim().length < 2) {
      nameInput.current?.focus();
      return toast("Give the token a name, e.g. the client and device", "error");
    }
    setCreating(true);
    const res = await createTokenAction({ name: name.trim(), expiresInDays: expiry, permissions: perms });
    setCreating(false);
    if (!res.ok) return toast(res.error, "error");
    setCreated(res.data!.token);
    setName("");
    pickAccess("read");
    router.refresh();
  };

  const revoke = async (t: Token) => {
    const ok = await confirmDialog({
      title: `Revoke “${t.name}”?`,
      body: "Clients using this token stop working immediately. This cannot be undone.",
      confirm: "Revoke token",
    });
    if (!ok) return;
    toastResult(await revokeTokenAction(t.id), "Token revoked");
    router.refresh();
  };

  const toggleServer = async (value: boolean) => {
    setOn(value);
    const res = await setMcpEnabled(value);
    if (!res.ok) setOn(!value);
    toastResult(res, value ? "MCP server enabled" : "MCP server turned off");
  };

  return (
    <>
      <PageHeader
        title="MCP Server"
        sub="Let AI agents like Claude, Cursor, or ChatGPT read, edit, and publish anything on your portfolio through the Model Context Protocol."
        actions={
          <>
            <a href="#mcp-tools" className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-[14px] font-semibold text-text hover:bg-surface-2 [&_svg]:size-4 [&_svg]:text-text-2">
              <BookOpen /> Docs
            </a>
            <AdminButton variant="primary" icon={<Plus />} onClick={() => nameInput.current?.focus()}>
              Generate token
            </AdminButton>
          </>
        }
      />

      <section className="flex flex-col gap-5 rounded-[16px] border border-border bg-surface p-5 lg:flex-row lg:items-center">
        <div className="flex w-[220px] shrink-0 flex-col gap-2">
          <Switch checked={on} onChange={toggleServer} label="Server enabled" />
          <span className="flex items-center gap-1.5 font-mono text-[11px] text-text-3">
            <span className={cn("size-[7px] rounded-full", on ? "bg-[#22C55E]" : "bg-text-3")} />
            {on ? "Online · Streamable HTTP" : "Offline · clients get 503"}
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[7px]">
          <span className="text-[12px] font-medium text-text-2">Server URL</span>
          <div className="flex items-center gap-2.5 rounded-[10px] border border-border bg-bg py-1.5 pr-1.5 pl-3.5">
            <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-text">{url}</span>
            <button type="button" onClick={() => copy(url, "Server URL")} className="flex items-center gap-1.5 rounded-[8px] bg-surface-2 px-2.5 py-1.5 text-[12px] font-medium text-text hover:brightness-125">
              <Copy className="size-3.5" /> Copy
            </button>
          </div>
        </div>
        <div className="flex gap-6">
          <Stat value={stats.calls} label="Calls · 24h" />
          <Stat value={stats.active} label="Active tokens" />
          <Stat value={stats.errors} label="Errors · 24h" tone={stats.errors ? "text-[#EF4444]" : undefined} />
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Connect a client" sub="Paste into your AI tool — replace the token with one generated here">
            <div className="flex w-fit max-w-full flex-wrap rounded-[10px] border border-border bg-bg p-[3px]">
              {Object.keys(snippets(url, MASK)).map((c) => (
                <button key={c} type="button" onClick={() => setClient(c)} className={cn("rounded-[7px] px-3 py-[5px] text-[12px]", c === client ? "bg-surface-2 font-semibold text-text" : "text-text-2 hover:text-text")}>
                  {c}
                </button>
              ))}
            </div>
            <div className="relative rounded-[12px] border border-border bg-bg p-4">
              <p className="mb-2 font-mono text-[10px] tracking-[0.6px] text-text-3 uppercase">{snippet.hint}</p>
              <pre className="overflow-x-auto pr-10 font-mono text-[12px] leading-[1.7] text-text-2">{snippet.code}</pre>
              <button type="button" aria-label="Copy snippet" onClick={() => copy(snippet.code.replace(/^\$ /, ""), "Snippet")} className="absolute top-3 right-3 grid size-8 place-items-center rounded-[8px] bg-surface-2 text-text-2 hover:text-text">
                <Copy className="size-3.5" />
              </button>
            </div>
          </Panel>

          <Panel title="Access tokens" sub="Tokens are hashed — the full value is only shown once at creation">
            {tokens.length === 0 ? (
              <p className="flex items-center justify-center gap-2 rounded-[12px] border border-dashed border-border py-8 text-[13px] text-text-3">
                <KeyRound className="size-4" /> No tokens yet — generate one to connect a client.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-[12px] border border-border">
                <table className="w-full min-w-[640px] text-left">
                  <thead className="bg-surface-2 font-mono text-[10px] tracking-[0.6px] text-text-3">
                    <tr className="h-9">
                      {["NAME", "TOKEN", "PERMISSIONS", "LAST USED", "EXPIRES", ""].map((h) => (
                        <th key={h} className="px-3.5 font-normal">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tokens.map((t) => {
                      const exp = expires(t);
                      const dead = !!t.revokedAt || exp.text === "Expired";
                      const label = describePermissions(t.permissions);
                      return (
                        <tr key={t.id} className={cn("h-14 border-t border-border", dead && "opacity-50")}>
                          <td className="px-3.5">
                            <p className="text-[13px] font-medium text-text">{t.name}</p>
                            <p className="font-mono text-[10px] text-text-3">Created {t.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
                          </td>
                          <td className="px-3.5 font-mono text-[12px] text-text-2">
                            {t.tokenPrefix}…{t.tokenLast4}
                          </td>
                          <td className="px-3.5">
                            <Badge tone={label === "Full access" ? "accent" : label === "Read only" ? "neutral" : "amber"} className="normal-case">
                              {label}
                            </Badge>
                          </td>
                          <td className="px-3.5 font-mono text-[11px] text-text-2">{t.lastUsedAt ? ago(t.lastUsedAt) : "Never"}</td>
                          <td className={cn("px-3.5 font-mono text-[11px]", exp.tone)}>{exp.text}</td>
                          <td className="w-10 px-3.5 text-right">
                            {!t.revokedAt && (
                              <button type="button" aria-label={`Revoke ${t.name}`} onClick={() => revoke(t)} className="text-text-3 hover:text-[#EF4444]">
                                <Trash2 className="size-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Recent activity" sub="Every tool call is logged with the token that made it">
            {stats.recent.length === 0 ? (
              <p className="py-4 text-center text-[13px] text-text-3">No calls yet.</p>
            ) : (
              <ul className="flex flex-col">
                {stats.recent.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 border-b border-border py-[9px] text-[12px] last:border-0">
                    <span className="w-11 shrink-0 font-mono text-text-3">{c.createdAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
                    <span className="w-[120px] shrink-0 truncate text-text-2">{c.tokenName}</span>
                    <span className="shrink-0 rounded-[6px] bg-surface-2 px-[7px] py-0.5 font-mono text-[11px] text-text">{c.tool}</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-text-3">{c.target ?? "—"}</span>
                    <span className={cn("shrink-0 font-mono text-[11px]", c.status < 400 ? "text-[#22C55E]" : "text-[#EF4444]")} title={c.message ?? undefined}>
                      {c.status} {c.status < 400 ? (STATUS_TEXT[c.status] ?? "OK") : `· ${STATUS_TEXT[c.status] ?? "error"}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <div id="mcp-tools" className="scroll-mt-[88px]">
            <Panel title={`Available tools · ${MCP_TOOLS.length}`} sub="What agents can call — limited by each token's permissions">
              {groups.map((g) => (
                <div key={g.level} className="flex flex-col gap-2">
                  <span className="font-mono text-[10px] tracking-[0.6px] text-text-3">{g.label}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {MCP_TOOLS.filter((t) => t.level === g.level).map((t) => (
                      <span key={t.name} title={t.description} className="cursor-help rounded-[6px] border border-border bg-bg px-2 py-1 font-mono text-[11px] text-text">
                        {t.name}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </Panel>
          </div>
        </div>

        <div className="flex flex-col gap-4 xl:sticky xl:top-[88px]">
          <Panel title="New token" sub="Generate a token for one client">
            <Field label="Name">
              <input ref={nameInput} className={inputClass} value={name} placeholder="Claude Desktop · iPad" maxLength={60} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Expires">
              <select className={inputClass} value={expiry ?? "never"} onChange={(e) => setExpiry(e.target.value === "never" ? null : (Number(e.target.value) as Expiry))}>
                <option value={7}>7 days</option>
                <option value={30}>30 days</option>
                <option value={90}>90 days</option>
                <option value={365}>1 year</option>
                <option value="never">Never</option>
              </select>
            </Field>
            <div className="flex flex-col gap-[7px]">
              <span className="text-[12px] font-medium text-text-2">Access</span>
              <div className="grid grid-cols-3 rounded-[10px] border border-border bg-bg p-[3px]">
                {(
                  [
                    ["read", "Read only"],
                    ["custom", "Custom"],
                    ["full", "Full access"],
                  ] as const
                ).map(([a, label]) => (
                  <button key={a} type="button" onClick={() => pickAccess(a)} className={cn("h-[30px] rounded-[7px] text-[12px]", access === a ? "bg-surface-2 font-semibold text-text" : "text-text-2 hover:text-text")}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-hidden rounded-[10px] border border-border">
              <div className="grid h-8 grid-cols-[1fr_48px_48px_48px] items-center bg-surface-2 px-2.5 font-mono text-[10px] tracking-[0.6px] text-text-3">
                <span>PAGE</span>
                <span className="text-center">READ</span>
                <span className="text-center">WRITE</span>
                <span className="text-center">DELETE</span>
              </div>
              {MCP_PAGES.map((p) => (
                <div key={p.id} className="grid h-9 grid-cols-[1fr_48px_48px_48px] items-center border-t border-border px-2.5">
                  <span className="text-[12px] text-text">{p.label}</span>
                  {(["read", "write", "delete"] as const).map((level) => (
                    <span key={level} className="flex justify-center">
                      <input
                        type="checkbox"
                        aria-label={`${p.label} ${level}`}
                        checked={perms[p.id][level]}
                        onChange={() => toggle(p.id, level)}
                        className={cn("size-4 cursor-pointer accent-[var(--accent)]", level === "delete" && "accent-[#EF4444]")}
                      />
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <AdminButton variant="primary" loading={creating} onClick={generate} icon={<KeyRound />} className="w-full">
              Generate token
            </AdminButton>
          </Panel>

          {created && (
            <section
              ref={(el) => el?.scrollIntoView({ behavior: "smooth", block: "nearest" })}
              className="flex scroll-mb-6 flex-col gap-3 rounded-[16px] border border-[#22C55E66] bg-[#22C55E14] p-[18px]"
            >
              <header className="flex items-center gap-2 text-[14px] font-semibold text-text">
                <CheckCircle2 className="size-[18px] text-[#22C55E]" /> Token created — copy it now
              </header>
              <div className="flex items-center gap-2 rounded-[10px] border border-border bg-bg py-1.5 pr-1.5 pl-3">
                <span className="min-w-0 flex-1 font-mono text-[12px] break-all text-text">{created}</span>
                <button type="button" aria-label="Copy token" onClick={() => copy(created, "Token")} className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-surface-2 text-text hover:brightness-125">
                  <Copy className="size-3.5" />
                </button>
              </div>
              <p className="text-[12px] text-text-2">For security it won&apos;t be shown again. Store it in your AI tool&apos;s MCP config — the snippets on the left now include it.</p>
              <AdminButton size="sm" variant="subtle" icon={<Check />} onClick={() => setCreated(null)} className="self-end">
                Done
              </AdminButton>
            </section>
          )}
        </div>
      </div>
    </>
  );
};
