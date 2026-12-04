"use client";

import { BarChart3, Bot, Cloud, FolderGit2, KeyRound, Keyboard, Mail, Music, RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { setNewReposAction, syncGithubAction, testEmailAction, testIntegration } from "@/app/admin/(panel)/integrations/actions";
import { toast, toastResult } from "@/components/admin/toast";
import { AdminButton, Badge, PageHeader } from "@/components/admin/ui";
import { GithubIcon } from "@/components/ui/BrandIcons";
import { cn } from "@/lib/cn";
import type { IntegrationId, IntegrationStatus } from "@/server/admin/integrations";

const ICONS: Record<IntegrationId, React.ComponentType<{ className?: string }>> = {
  spotify: Music,
  github: GithubIcon,
  githubImport: FolderGit2,
  monkeytype: Keyboard,
  analytics: BarChart3,
  omniroute: Sparkles,
  cloudflare: Cloud,
  google: KeyRound,
  email: Mail,
  mcp: Bot,
};

const STATE = {
  connected: { tone: "green", label: "Connected" },
  attention: { tone: "amber", label: "Needs attention" },
  off: { tone: "neutral", label: "Not set up" },
} as const;

export const Integrations = ({ initial, flash }: { initial: IntegrationStatus[]; flash: string | null }) => {
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState<IntegrationId | null>(null);
  const [shown, setShown] = useState<IntegrationId | null>(null);

  const retest = async (id: IntegrationId) => {
    setBusy(id);
    const res = await testIntegration(id);
    setBusy(null);
    if (!res.ok) return toast(res.error, "error");
    setItems((all) => all.map((i) => (i.id === id ? res.data! : i)));
    toast(`${res.data!.name}: ${STATE[res.data!.state].label}`, res.data!.state === "connected" ? "ok" : "error");
  };

  const reload = async (id: IntegrationId) => {
    const res = await testIntegration(id);
    if (res.ok) setItems((all) => all.map((i) => (i.id === id ? res.data! : i)));
  };

  const syncGithub = async () => {
    setBusy("githubImport");
    try {
      const res = await syncGithubAction();
      if (!res.ok) toast(res.error, "error");
      else {
        const { imported, errors } = res.data!;
        if (imported.length) toast(`Imported ${imported.length}`);
        else if (errors.length) toast(`${errors[0].repo}: ${errors[0].message}`, "error");
        else toast("Nothing new");
      }
      await reload("githubImport");
    } catch {
      toast("Sync failed", "error");
    } finally {
      setBusy(null);
    }
  };

  const toggleNewRepos = async (on: boolean) => {
    setBusy("githubImport");
    try {
      toastResult(await setNewReposAction(on), on ? "New repos will import too" : "Topic only");
      await reload("githubImport");
    } catch {
      toast("Could not save", "error");
    } finally {
      setBusy(null);
    }
  };

  const ordered = [...items].sort((a, b) => (a.state === "attention" ? -1 : 0) - (b.state === "attention" ? -1 : 0));

  return (
    <>
      <PageHeader title="Integrations" sub="Services that power the Dashboard, Chat, Smart Talk, and Contact form. Secrets live in Cloudflare Worker secrets." />
      {flash && (
        <p className={cn("rounded-[12px] border px-4 py-3 text-[13px]", flash === "connected" ? "border-[#22C55E66] text-[#22C55E]" : "border-[#EF444466] text-[#EF4444]")}>
          {flash === "connected" ? "Spotify reconnected — now playing will update within a few seconds." : "Spotify connection failed. Check that the redirect URI is registered in your Spotify app."}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ordered.map((i) => {
          const Icon = ICONS[i.id];
          const state = STATE[i.state];
          return (
            <section key={i.id} className={cn("flex flex-col gap-4 rounded-[16px] border bg-surface p-5", i.state === "attention" ? "border-[#F59E0B66]" : "border-border")}>
              <header className="flex items-start justify-between gap-3">
                <span className="grid size-11 place-items-center rounded-[12px] bg-surface-2 text-text">
                  <Icon className="size-5" />
                </span>
                <Badge tone={state.tone}>{state.label}</Badge>
              </header>
              <div className="flex flex-col gap-1">
                <h2 className="text-[15px] font-semibold text-text">{i.name}</h2>
                <p className="text-[12px] text-text-3">{i.description}</p>
              </div>
              <p className="min-h-[34px] font-mono text-[11px] leading-[1.5] text-text-2">{i.detail}</p>
              {shown === i.id && i.secrets.length > 0 && (
                <div className="rounded-[10px] bg-bg p-3 font-mono text-[11px] text-text-2">
                  {i.secrets.map((s) => (
                    <p key={s}>bunx wrangler secret put {s}</p>
                  ))}
                </div>
              )}
              <div className="mt-auto flex flex-wrap gap-2">
                {i.id === "spotify" && (
                  // OAuth starts in a route handler, so this must be a full navigation.
                  // eslint-disable-next-line @next/next/no-html-link-for-pages
                  <a href="/api/admin/integrations/spotify/connect" className="flex items-center gap-2 rounded-[10px] bg-accent px-3 py-2 text-[13px] font-semibold text-on-accent">
                    <RefreshCw className="size-4" /> Reconnect
                  </a>
                )}
                {i.id === "email" && (
                  <AdminButton size="sm" variant="primary" icon={<Mail />} onClick={async () => toastResult(await testEmailAction(), "Test email sent")}>
                    Test email
                  </AdminButton>
                )}
                {i.id === "githubImport" && (
                  <>
                    <AdminButton size="sm" variant="primary" loading={busy === i.id} icon={<RefreshCw />} onClick={syncGithub}>
                      Sync now
                    </AdminButton>
                    <AdminButton size="sm" variant="subtle" disabled={busy === i.id} onClick={() => toggleNewRepos(!i.newRepos)}>
                      Also new repos: {i.newRepos ? "On" : "Off"}
                    </AdminButton>
                  </>
                )}
                {i.id === "mcp" ? (
                  <Link href="/admin/mcp" className="flex items-center rounded-[10px] border border-border px-3 py-2 text-[13px] font-semibold text-text hover:bg-surface-2">
                    Manage
                  </Link>
                ) : (
                  <AdminButton size="sm" loading={busy === i.id} icon={<RefreshCw />} onClick={() => retest(i.id)}>
                    Test
                  </AdminButton>
                )}
                {i.secrets.length > 0 && (
                  <AdminButton size="sm" variant="subtle" onClick={() => setShown(shown === i.id ? null : i.id)}>
                    Configure
                  </AdminButton>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
};
