"use client";

import { AlertTriangle, Check, GripVertical, ImageIcon, Mail, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { saveSettings } from "@/app/admin/(panel)/settings/actions";
import { toast } from "@/components/admin/toast";
import { AdminButton, Badge, Field, PageHeader, Panel, Switch, inputClass } from "@/components/admin/ui";
import { GithubIcon, InstagramIcon, LinkedinIcon } from "@/components/ui/BrandIcons";
import { MediaPicker } from "@/features/admin/projects/MediaPicker";
import { cn } from "@/lib/cn";
import { moveTo } from "@/lib/reorder";
import type { SettingsAdmin as Initial, SocialLinkInput } from "@/server/admin/settings";

type Link = Initial["social"][number];
type Platform = SocialLinkInput["name"];

const PLATFORMS: Record<Platform, { label: string; icon: React.ComponentType<{ className?: string }>; placeholder: string }> = {
  email: { label: "Email", icon: Mail, placeholder: "mailto:you@example.com" },
  instagram: { label: "Instagram", icon: InstagramIcon, placeholder: "https://www.instagram.com/…" },
  linkedin: { label: "LinkedIn", icon: LinkedinIcon, placeholder: "https://www.linkedin.com/in/…" },
  github: { label: "GitHub", icon: GithubIcon, placeholder: "https://github.com/…" },
};

const SECTIONS = [
  { id: "social", label: "Social links" },
  { id: "seo", label: "SEO & sharing" },
  { id: "access", label: "Admin access" },
  { id: "site", label: "Site options" },
] as const;

const Row = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <div className={cn("flex items-center gap-3 rounded-[10px] border border-border bg-bg px-3 py-2.5", className)}>{children}</div>
);

export const SettingsAdmin = ({ initial, me }: { initial: Initial; me: string }) => {
  const router = useRouter();
  const [social, setSocial] = useState<Link[]>(initial.social);
  const [seo, setSeo] = useState(initial.seo);
  const [ogPreview, setOgPreview] = useState(initial.ogImageUrl);
  const [admins, setAdmins] = useState(initial.admins);
  const [site, setSite] = useState({ maintenance: initial.site.maintenance, defaultLocale: initial.site.defaultLocale });
  const [keywords, setKeywords] = useState(initial.seo.keywords.join(", "));
  const [editing, setEditing] = useState<Platform | null>(null);
  const [adding, setAdding] = useState(false);
  const [invite, setInvite] = useState<string | null>(null);
  const [dragged, setDragged] = useState<Platform | null>(null);
  const [picker, setPicker] = useState(false);
  const [active, setActive] = useState<(typeof SECTIONS)[number]["id"]>("social");
  const [saving, setSaving] = useState(false);

  const state = { social, seo: { ...seo, keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean) }, admins, site };
  const dirty =
    JSON.stringify(state) !==
    JSON.stringify({ social: initial.social, seo: initial.seo, admins: initial.admins, site: { maintenance: initial.site.maintenance, defaultLocale: initial.site.defaultLocale } });

  const unused = (Object.keys(PLATFORMS) as Platform[]).filter((p) => !social.some((l) => l.name === p));
  const patchLink = (name: Platform, patch: Partial<Link>) => setSocial((all) => all.map((l) => (l.name === name ? { ...l, ...patch } : l)));

  const drop = (target: Platform) => {
    if (!dragged || dragged === target) return;
    setSocial(moveTo(social, social.findIndex((l) => l.name === dragged), social.findIndex((l) => l.name === target)));
    setDragged(null);
  };

  const addInvite = () => {
    const email = invite?.trim().toLowerCase() ?? "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast("Enter a valid Google account email", "error");
    if (initial.owners.includes(email) || admins.includes(email)) return toast("That account already has access", "error");
    setAdmins([...admins, email]);
    setInvite(null);
  };

  const jump = (id: (typeof SECTIONS)[number]["id"]) => {
    setActive(id);
    document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const save = async () => {
    setSaving(true);
    const res = await saveSettings(state);
    setSaving(false);
    if (!res.ok) {
      let message = res.error;
      try {
        message = (JSON.parse(res.error) as { message: string }[])[0]?.message ?? res.error;
      } catch {}
      toast(message, "error");
      return;
    }
    setEditing(null);
    toast("Settings saved");
    router.refresh();
  };

  return (
    <>
      <PageHeader
        title="Settings"
        sub="Social links, SEO, admin access, and site-wide options."
        status={dirty ? <><span className="size-[7px] rounded-full bg-[#F59E0B]" />Unsaved changes</> : undefined}
        actions={
          <AdminButton variant="primary" size="sm" loading={saving} disabled={!dirty} onClick={save} icon={<Check />}>
            Save changes
          </AdminButton>
        }
      />

      <div className="flex items-start gap-7">
        <nav className="sticky top-[88px] hidden w-[200px] shrink-0 flex-col gap-0.5 lg:flex">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => jump(s.id)}
              className={cn("rounded-[9px] px-3 py-2 text-left text-[13px]", active === s.id ? "bg-surface-2 font-semibold text-text" : "text-text-2 hover:text-text")}
            >
              {s.label}
            </button>
          ))}
        </nav>

        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div id="settings-social" className="scroll-mt-[88px]">
            <Panel
              title="Social links"
              sub="Shown on Contact, Home CTA, and footer · drag to reorder"
              actions={
                unused.length > 0 && (
                  <div className="relative">
                    <AdminButton size="sm" icon={<Plus />} onClick={() => setAdding(!adding)}>
                      Add link
                    </AdminButton>
                    {adding && (
                      <div className="absolute top-full right-0 z-10 mt-1.5 flex w-44 flex-col rounded-[12px] border border-border bg-surface p-1 shadow-[0_12px_32px_#00000059]">
                        {unused.map((p) => {
                          const { icon: Icon, label } = PLATFORMS[p];
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => {
                                setSocial([...social, { name: p, handle: null, href: "", isVisible: true }]);
                                setEditing(p);
                                setAdding(false);
                              }}
                              className="flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[13px] text-text hover:bg-surface-2"
                            >
                              <Icon className="size-4" /> {label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )
              }
            >
              <div className="flex flex-col gap-2">
                {social.length === 0 && <p className="py-4 text-center text-[13px] text-text-3">No social links yet.</p>}
                {social.map((l) => {
                  const { icon: Icon, label, placeholder } = PLATFORMS[l.name];
                  return (
                    <div
                      key={l.name}
                      draggable={editing !== l.name}
                      onDragStart={() => setDragged(l.name)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => drop(l.name)}
                      onDragEnd={() => setDragged(null)}
                      className={cn(dragged === l.name && "opacity-50")}
                    >
                      <Row className={cn(editing === l.name && "flex-wrap")}>
                        <GripVertical className="size-[15px] shrink-0 cursor-grab text-text-3" />
                        <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-surface-2 text-text">
                          <Icon className="size-[15px]" />
                        </span>
                        <span className="w-[110px] shrink-0 text-[13px] font-medium text-text">{label}</span>
                        <span className={cn("min-w-0 flex-1 truncate font-mono text-[11px]", l.href ? "text-text-2" : "text-[#F59E0B]")}>{l.href || "Add a link"}</span>
                        <Switch checked={l.isVisible} onChange={(v) => patchLink(l.name, { isVisible: v })} />
                        <button type="button" aria-label={`Edit ${label}`} onClick={() => setEditing(editing === l.name ? null : l.name)} className="text-text-2 hover:text-text">
                          {editing === l.name ? <X className="size-[15px]" /> : <Pencil className="size-[15px]" />}
                        </button>
                        <button type="button" aria-label={`Remove ${label}`} onClick={() => setSocial(social.filter((x) => x.name !== l.name))} className="text-text-3 hover:text-[#EF4444]">
                          <Trash2 className="size-[15px]" />
                        </button>
                        {editing === l.name && (
                          <div className="grid w-full gap-3 border-t border-border pt-3 md:grid-cols-[1fr_200px]">
                            <Field label="Link">
                              <input autoFocus className={inputClass} value={l.href} placeholder={placeholder} onChange={(e) => patchLink(l.name, { href: e.target.value })} />
                            </Field>
                            <Field label="Handle" hint="shown on cards">
                              <input className={inputClass} value={l.handle ?? ""} placeholder="@handle" onChange={(e) => patchLink(l.name, { handle: e.target.value || null })} />
                            </Field>
                          </div>
                        )}
                      </Row>
                    </div>
                  );
                })}
              </div>
            </Panel>
          </div>

          <div id="settings-seo" className="scroll-mt-[88px]">
            <Panel title="SEO & sharing" sub="Metadata used for search engines and link previews">
              <div className="flex flex-col gap-4 md:flex-row">
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <Field label="Site title" hint={`${seo.title.length}/60`}>
                    <input className={inputClass} value={seo.title} onChange={(e) => setSeo({ ...seo, title: e.target.value })} />
                  </Field>
                  <Field label="Description" hint={`${seo.description.length}/160`}>
                    <textarea rows={2} className={cn(inputClass, "resize-y")} value={seo.description} onChange={(e) => setSeo({ ...seo, description: e.target.value })} />
                  </Field>
                  <Field label="Keywords" hint="comma-separated">
                    <input className={inputClass} value={keywords} onChange={(e) => setKeywords(e.target.value)} />
                  </Field>
                </div>
                <div className="flex w-full shrink-0 flex-col gap-1.5 md:w-[300px]">
                  <span className="text-[12px] font-medium text-text-2">Share image (1200×630)</span>
                  {ogPreview ? (
                    <div className="group relative overflow-hidden rounded-[12px] border border-border bg-bg">
                      {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
                      <img src={ogPreview} alt="Share image" className="aspect-[1200/630] w-full object-cover" />
                      <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-gradient-to-t from-black/70 p-2.5">
                        <AdminButton size="sm" onClick={() => setPicker(true)}>
                          Change
                        </AdminButton>
                        <AdminButton
                          size="sm"
                          variant="danger"
                          className="bg-surface"
                          onClick={() => {
                            setSeo({ ...seo, ogImage: null });
                            setOgPreview(null);
                          }}
                        >
                          Remove
                        </AdminButton>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPicker(true)}
                      className="flex min-h-[158px] flex-col items-start gap-2 rounded-[12px] border border-border bg-bg p-3 text-left hover:border-accent"
                    >
                      <AlertTriangle className="size-5 text-[#F59E0B]" />
                      <span className="text-[12px] font-medium text-[#F59E0B]">No share image yet — link previews use the logo lockup</span>
                      <span className="mt-auto flex items-center gap-1.5 font-mono text-[11px] text-accent">
                        <ImageIcon className="size-3.5" /> Pick from Media Library
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </Panel>
          </div>

          <div id="settings-access" className="scroll-mt-[88px]">
            <Panel
              title="Admin access"
              sub="Google accounts allowed into /admin · owners come from ADMIN_EMAILS"
              actions={
                invite === null && (
                  <AdminButton size="sm" icon={<Plus />} onClick={() => setInvite("")}>
                    Invite
                  </AdminButton>
                )
              }
            >
              <div className="flex flex-col gap-2">
                {[...initial.owners.map((e) => ({ email: e, owner: true })), ...admins.map((e) => ({ email: e, owner: false }))].map(({ email, owner }) => (
                  <Row key={email}>
                    <span className={cn("grid size-[30px] shrink-0 place-items-center rounded-full text-[12px] font-bold uppercase", owner ? "bg-accent text-on-accent" : "bg-surface-2 text-text")}>{email[0]}</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-text">
                      {email}
                      {email === me && <span className="text-text-3">  (you)</span>}
                    </span>
                    <span className="rounded-full bg-surface-2 px-2.5 py-[3px] text-[12px] text-text">{owner ? "Owner" : "Admin"}</span>
                    {!owner && (
                      <button type="button" aria-label={`Remove ${email}`} onClick={() => setAdmins(admins.filter((a) => a !== email))} className="text-text-3 hover:text-[#EF4444]">
                        <Trash2 className="size-[15px]" />
                      </button>
                    )}
                  </Row>
                ))}
                {invite !== null && (
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      addInvite();
                    }}
                  >
                    <input autoFocus type="email" className={inputClass} placeholder="name@gmail.com" value={invite} onChange={(e) => setInvite(e.target.value)} />
                    <AdminButton type="submit" size="sm" variant="primary">
                      Add
                    </AdminButton>
                    <AdminButton size="sm" variant="subtle" onClick={() => setInvite(null)}>
                      Cancel
                    </AdminButton>
                  </form>
                )}
                <p className="text-[11px] text-text-3">Invited accounts can sign in with Google once you save. Removing someone takes away access right away.</p>
              </div>
            </Panel>
          </div>

          <div id="settings-site" className="scroll-mt-[88px]">
            <Panel title="Site options">
              <div className="flex flex-col">
                <div className="flex items-center gap-3 border-b border-border py-2.5">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center gap-2 text-[13px] font-medium text-[#EF4444]">
                      Maintenance mode {initial.site.maintenance && <Badge tone="red">On</Badge>}
                    </span>
                    <span className="text-[11px] text-text-3">Show a ‘back soon’ page to visitors; admins can still browse</span>
                  </div>
                  <Switch checked={site.maintenance} onChange={(v) => setSite({ ...site, maintenance: v })} />
                </div>
                <div className="flex items-center gap-3 py-2.5">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[13px] font-medium text-text">Default language</span>
                    <span className="text-[11px] text-text-3">
                      {site.defaultLocale === "en" ? "English · visitors can switch to Indonesian" : "Indonesian · visitors can switch to English"}
                    </span>
                  </div>
                  <select
                    aria-label="Default language"
                    value={site.defaultLocale}
                    onChange={(e) => setSite({ ...site, defaultLocale: e.target.value as "en" | "id" })}
                    className="rounded-[9px] border border-border bg-bg px-3 py-[7px] font-mono text-[12px] text-text uppercase outline-none focus:border-accent"
                  >
                    <option value="en">EN</option>
                    <option value="id">ID</option>
                  </select>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </div>

      <MediaPicker
        open={picker}
        onClose={() => setPicker(false)}
        onPick={(m) => {
          setSeo({ ...seo, ogImage: m.key });
          setOgPreview(m.url);
        }}
      />
    </>
  );
};
