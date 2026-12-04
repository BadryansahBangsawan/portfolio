"use client";

import { ArrowDown, ArrowUp, Check, ExternalLink, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { saveHomeProfile } from "@/app/admin/(panel)/home/actions";
import { fieldErrors } from "@/components/admin/errors";
import { toast } from "@/components/admin/toast";
import { AdminButton, Field, PageHeader, Panel, Switch, inputClass } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import type { Settings } from "@/server/settings";

type Lang = "en" | "id";
type Profile = Settings<"profile">;
type Home = Settings<"home">;

const SECTION_INFO: Record<Home["sections"][number]["id"], { label: string; sub: string }> = {
  hero: { label: "Hero", sub: "Name, bio, CTAs" },
  glance: { label: "At a glance", sub: "Spotify · GitHub · Monkeytype · Stack · Smart Talk · Chat" },
  work: { label: "Selected work", sub: "Featured projects carousel" },
  journey: { label: "Journey", sub: "Career & education timeline" },
  cta: { label: "Contact CTA", sub: "Email + social links" },
};

/** Chip input for short strings (roles, stack). */
const Chips = ({ items, onChange, placeholder, highlighted = 0 }: { items: string[]; onChange: (v: string[]) => void; placeholder: string; highlighted?: number }) => {
  const [draft, setDraft] = useState("");
  return (
    <div className={cn(inputClass, "flex flex-wrap items-center gap-1.5 py-2")}>
      {items.map((s, i) => (
        <span key={`${s}-${i}`} className={cn("flex items-center gap-1.5 rounded-[7px] py-1 pr-1.5 pl-2.5 text-[12px]", i < highlighted ? "bg-accent-soft text-accent" : "bg-surface-2 text-text")}>
          {s}
          <button type="button" aria-label={`Remove ${s}`} onClick={() => onChange(items.filter((_, j) => j !== i))} className="opacity-60 hover:opacity-100">
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && draft.trim()) {
            e.preventDefault();
            onChange([...items, draft.trim()]);
            setDraft("");
          } else if (e.key === "Backspace" && !draft && items.length) onChange(items.slice(0, -1));
        }}
        placeholder={placeholder}
        className="min-w-[120px] flex-1 bg-transparent py-0.5 text-[13px] text-text outline-none placeholder:text-text-3"
      />
    </div>
  );
};

export const HomeProfileEditor = ({ initialProfile, initialHome }: { initialProfile: Profile; initialHome: Home }) => {
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const [home, setHome] = useState(initialHome);
  const [lang, setLang] = useState<Lang>("en");
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify([profile, home]) !== JSON.stringify([initialProfile, initialHome]);

  const p = <K extends keyof Profile>(k: K, v: Profile[K]) => setProfile((x) => ({ ...x, [k]: v }));
  const local = <K extends "roles" | "bio" | "statusText" | "currentRoleDetail">(k: K, v: Profile[K][Lang]) =>
    setProfile((x) => ({ ...x, [k]: { ...x[k], [lang]: v } }));

  const moveSection = (i: number, d: -1 | 1) => {
    const next = [...home.sections];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setHome({ ...home, sections: next });
  };

  const save = async () => {
    setSaving(true);
    const res = await saveHomeProfile(profile, home);
    setSaving(false);
    if (!res.ok) {
      toast(fieldErrors(res.error) ? "Some fields are invalid" : res.error, "error");
      return;
    }
    toast("Home & Profile saved");
    router.refresh();
  };

  return (
    <>
      <PageHeader
        title="Home & Profile"
        sub="Hero text, availability, homepage sections, and tech stack."
        status={dirty ? <><span className="size-[7px] rounded-full bg-[#F59E0B]" />Unsaved changes</> : undefined}
        actions={
          <>
            <div className="flex rounded-[9px] border border-border bg-bg p-[3px]">
              {(["en", "id"] as const).map((l) => (
                <button key={l} type="button" onClick={() => setLang(l)} className={cn("rounded-[7px] px-2.5 py-1 font-mono text-[11px] uppercase", l === lang ? "bg-surface-2 text-text" : "text-text-3")}>
                  {l}
                </button>
              ))}
            </div>
            <AdminButton variant="primary" loading={saving} onClick={save}>
              Save <Check />
            </AdminButton>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Hero">
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="First name">
                <input className={inputClass} value={profile.firstName} onChange={(e) => p("firstName", e.target.value)} />
              </Field>
              <Field label="Last name">
                <input className={inputClass} value={profile.lastName} onChange={(e) => p("lastName", e.target.value)} />
              </Field>
            </div>
            <Field label={`Rotating roles (${lang.toUpperCase()})`} hint="Enter to add">
              <Chips items={profile.roles[lang]} onChange={(v) => local("roles", v)} placeholder="Add role…" />
            </Field>
            <Field label={`Bio (${lang.toUpperCase()})`} hint={`${profile.bio[lang].length} chars`}>
              <textarea className={cn(inputClass, "min-h-[90px] resize-y")} value={profile.bio[lang]} onChange={(e) => local("bio", e.target.value)} />
            </Field>
            <div className="grid gap-3 md:grid-cols-3">
              <Field label="Location">
                <input className={inputClass} value={profile.location} onChange={(e) => p("location", e.target.value)} />
              </Field>
              <Field label="Work mode">
                <input className={inputClass} value={profile.workMode} onChange={(e) => p("workMode", e.target.value)} />
              </Field>
              <Field label="Focus">
                <input className={inputClass} value={profile.focus} onChange={(e) => p("focus", e.target.value)} />
              </Field>
              <Field label="Current role" hint="Journey · NOW">
                <input className={inputClass} value={profile.currentRole} onChange={(e) => p("currentRole", e.target.value)} />
              </Field>
              <Field label={`Role detail (${lang.toUpperCase()})`} className="md:col-span-2">
                <input className={inputClass} value={profile.currentRoleDetail[lang]} onChange={(e) => local("currentRoleDetail", e.target.value)} />
              </Field>
            </div>
          </Panel>

          <Panel title="Availability" sub="Shown in the top bar and status pill">
            <Switch checked={profile.openToWork} onChange={(v) => p("openToWork", v)} label="Open to work" sub="Green dot in the status pill" />
            <div className="grid gap-3 md:grid-cols-3">
              <Field label={`Status text (${lang.toUpperCase()})`}>
                <input className={inputClass} value={profile.statusText[lang]} onChange={(e) => local("statusText", e.target.value)} />
              </Field>
              <Field label="City">
                <input className={inputClass} value={profile.city} onChange={(e) => p("city", e.target.value)} />
              </Field>
              <Field label="Timezone label">
                <input className={inputClass} value={profile.timezoneLabel} onChange={(e) => p("timezoneLabel", e.target.value)} />
              </Field>
            </div>
          </Panel>

          <Panel title="Homepage sections" sub="Toggle and reorder blocks on the Home page">
            <div className="flex flex-col">
              {home.sections.map((s, i) => (
                <div key={s.id} className="flex items-center gap-3 border-b border-border py-3 last:border-0">
                  <div className="flex flex-col">
                    <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => moveSection(i, -1)} className="text-text-3 hover:text-text disabled:opacity-30">
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button type="button" aria-label="Move down" disabled={i === home.sections.length - 1} onClick={() => moveSection(i, 1)} className="text-text-3 hover:text-text disabled:opacity-30">
                      <ArrowDown className="size-3.5" />
                    </button>
                  </div>
                  <div className="flex-1">
                    <Switch
                      checked={s.enabled}
                      onChange={(v) => setHome({ ...home, sections: home.sections.map((x) => (x.id === s.id ? { ...x, enabled: v } : x)) })}
                      label={SECTION_INFO[s.id].label}
                      sub={SECTION_INFO[s.id].sub}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Tech stack" sub={`${home.stack.length} tools · first ${home.highlighted} highlighted on Home`}>
            <Chips items={home.stack} highlighted={home.highlighted} onChange={(stack) => setHome({ ...home, stack })} placeholder="Add tool…" />
            <Field label="Highlighted tools" className="w-40">
              <input className={inputClass} type="number" min={0} max={home.stack.length} value={home.highlighted} onChange={(e) => setHome({ ...home, highlighted: Math.max(0, Number(e.target.value) || 0) })} />
            </Field>
            <Field label={`Smart Talk suggestions on Home (${lang.toUpperCase()})`}>
              <Chips items={home.smartTalkSuggestions[lang]} onChange={(v) => setHome({ ...home, smartTalkSuggestions: { ...home.smartTalkSuggestions, [lang]: v } })} placeholder="Add suggestion…" />
            </Field>
          </Panel>
        </div>

        <div className="flex flex-col gap-4 xl:sticky xl:top-[84px] xl:self-start">
          <Panel title="Live preview" sub={`Home hero · ${lang.toUpperCase()}`}>
            <div className="flex flex-col gap-3 rounded-[12px] border border-border bg-bg p-5">
              <span className="flex w-fit items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-[10px] text-text-2">
                <span className={cn("size-1.5 rounded-full", profile.openToWork ? "bg-[#22C55E]" : "bg-text-3")} />
                {profile.statusText[lang]} · {profile.city}
              </span>
              <p className="font-display text-[40px] leading-[0.95] font-bold tracking-[-1.5px] text-text">{profile.firstName}</p>
              <p className="font-serif text-[40px] leading-[0.95] tracking-[-0.8px] text-text italic">{profile.lastName}</p>
              <p className="font-mono text-[12px] text-accent">→ {profile.roles[lang][0] ?? "…"}</p>
              <p className="text-[13px] leading-[1.6] text-text-2">{profile.bio[lang]}</p>
            </div>
            <a href={`/${lang}`} target="_blank" className="flex items-center gap-1.5 font-mono text-[12px] text-text-2 hover:text-accent">
              <ExternalLink className="size-3.5" /> Open live Home
            </a>
          </Panel>
        </div>
      </div>
    </>
  );
};
