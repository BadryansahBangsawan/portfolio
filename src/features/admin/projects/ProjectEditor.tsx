"use client";

import { Bold, Check, Code, Eye, Heading2, ImagePlus, Italic, Link2, List, Trash2, UploadCloud, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { removeProject, saveProject } from "@/app/admin/(panel)/projects/actions";
import { confirmDialog } from "@/components/admin/confirm";
import { toast, toastResult } from "@/components/admin/toast";
import { AdminButton, Field, PageHeader, Panel, Switch, inputClass } from "@/components/admin/ui";
import { Markdown } from "@/components/ui/Markdown";
import { cn } from "@/lib/cn";
import { mediaUrl } from "@/lib/media";
import type { AdminProject } from "@/server/admin/projects";

import { uploadFiles } from "../media/upload";

import { MediaPicker, type PickedMedia } from "./MediaPicker";

type Form = {
  title: string;
  slug: string;
  description: string;
  category: string;
  type: string;
  sortOrder: string;
  stacks: string[];
  linkDemo: string;
  linkGithub: string;
  content: string;
  coverKey: string | null;
  gallery: string[];
  isVisible: boolean;
  isFeatured: boolean;
};

const slugify = (t: string) =>
  t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

const toForm = (p: AdminProject | null): Form => ({
  title: p?.title ?? "",
  slug: p?.slug ?? "",
  description: p?.description ?? "",
  category: p?.category ?? "",
  type: p?.type ?? "",
  sortOrder: p ? String(p.sortOrder) : "",
  stacks: p?.stacks ?? [],
  linkDemo: p?.linkDemo ?? "",
  linkGithub: p?.linkGithub ?? "",
  content: p?.content ?? "",
  coverKey: p?.coverKey ?? null,
  gallery: p?.gallery ?? [],
  isVisible: p?.isVisible ?? false,
  isFeatured: p?.isFeatured ?? false,
});

const TOOLS = [
  { id: "bold", icon: Bold, label: "Bold" },
  { id: "italic", icon: Italic, label: "Italic" },
  { id: "heading", icon: Heading2, label: "Heading" },
  { id: "list", icon: List, label: "List" },
  { id: "link", icon: Link2, label: "Link" },
  { id: "image", icon: ImagePlus, label: "Image" },
  { id: "code", icon: Code, label: "Code" },
] as const;

const since = (ts: number) => {
  const m = Math.round((Date.now() - ts) / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

export const ProjectEditor = ({ project, categories }: { project: AdminProject | null; categories: string[] }) => {
  const router = useRouter();
  const [form, setForm] = useState<Form>(() => toForm(project));
  const [saved, setSaved] = useState<Form>(() => toForm(project));
  const [savedAt, setSavedAt] = useState<number | null>(project?.updatedAt.getTime() ?? null);
  const [slugTouched, setSlugTouched] = useState(!!project);
  const [stackDraft, setStackDraft] = useState("");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [picker, setPicker] = useState<null | "cover" | "gallery" | "content">(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [, setTick] = useState(0);
  const editor = useRef<HTMLTextAreaElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  // "last saved N min ago" stays current; warn before leaving with edits.
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = useCallback(async () => {
    setSaving(true);
    setErrors({});
    const res = await saveProject(project?.id ?? null, {
      ...form,
      type: form.type || null,
      linkDemo: form.linkDemo || null,
      linkGithub: form.linkGithub || null,
      content: form.content || null,
      category: form.category || "Other",
      sortOrder: form.sortOrder ? Number(form.sortOrder) : undefined,
      isDraft: false,
    });
    setSaving(false);
    if (!res.ok) {
      // zod messages come back as JSON; show them next to the fields.
      try {
        const issues = JSON.parse(res.error) as { path: string[]; message: string }[];
        setErrors(Object.fromEntries(issues.map((i) => [i.path[0], i.message])));
        toast("Please fix the highlighted fields", "error");
      } catch {
        toast(res.error, "error");
      }
      return;
    }
    toast("Project saved");
    setSaved(form);
    setSavedAt(res.data?.updatedAt ?? Date.now());
    if (!project && res.data) router.replace(`/admin/projects/${res.data.id}`);
    else router.refresh();
  }, [form, project, router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  const uploadCover = async (files: FileList | File[]) => {
    if (!files.length) return;
    setUploading(true);
    try {
      const [item] = await uploadFiles([files[0]], "projects", form.title ? `Homepage of ${form.title}` : undefined);
      set("coverKey", item.key);
    } catch (error) {
      toast((error as Error).message, "error");
    } finally {
      setUploading(false);
    }
  };

  /** Wraps the selection in the content editor with before/after text. */
  const wrap = (before: string, after = before, fallback = "text") => {
    const el = editor.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const inner = value.slice(s, e) || fallback;
    const next = value.slice(0, s) + before + inner + after + value.slice(e);
    set("content", next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + inner.length);
    });
  };
  const insertLine = (prefix: string) => {
    const el = editor.current;
    if (!el) return;
    const start = el.value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    set("content", el.value.slice(0, start) + prefix + el.value.slice(start));
    requestAnimationFrame(() => el.focus());
  };

  const runTool = (id: (typeof TOOLS)[number]["id"]) => {
    if (id === "bold") wrap("**");
    else if (id === "italic") wrap("_");
    else if (id === "heading") insertLine("## ");
    else if (id === "list") insertLine("- ");
    else if (id === "link") wrap("[", "](https://)", "link text");
    else if (id === "image") setPicker("content");
    else wrap("`");
  };

  const pick = (m: PickedMedia) => {
    if (picker === "cover") set("coverKey", m.key);
    if (picker === "gallery") set("gallery", [...form.gallery, m.key]);
    if (picker === "content") wrap(`![${m.alt ?? m.filename}](${m.url}`, ")", "");
  };

  const remove = async () => {
    if (!project) return;
    if (!(await confirmDialog({ title: `Delete “${project.title}”?`, body: "Deleting removes the project and its images permanently." }))) return;
    if (toastResult(await removeProject(project.id), "Project deleted")) router.replace("/admin/projects");
  };

  const cover = mediaUrl(form.coverKey);
  const error = (key: keyof Form) => errors[key] && <span className="text-[11px] text-[#EF4444]">{errors[key]}</span>;

  return (
    <>
      <PageHeader
        back="/admin/projects"
        title={form.title || "New project"}
        status={
          <>
            <span className={cn("size-[7px] rounded-full", dirty ? "bg-[#F59E0B]" : "bg-[#22C55E]")} />
            {dirty ? "Unsaved changes" : "All changes saved"}
            {savedAt && ` · last saved ${since(savedAt)}`}
          </>
        }
        actions={
          <>
            {project && (
              <AdminButton icon={<Eye />} onClick={() => window.open(`/en/projects/${saved.slug}`, "_blank")}>
                Preview
              </AdminButton>
            )}
            <AdminButton variant="primary" loading={saving} onClick={save}>
              {project ? "Save changes" : "Create project"} <Check />
            </AdminButton>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Basics">
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Title">
                <input
                  className={inputClass}
                  value={form.title}
                  onChange={(e) => {
                    set("title", e.target.value);
                    if (!slugTouched) set("slug", slugify(e.target.value));
                  }}
                />
                {error("title")}
              </Field>
              <Field label="Slug" hint={slugTouched ? undefined : "auto from title"}>
                <span className={cn(inputClass, "flex items-center gap-0.5 py-0 pr-0")}>
                  <span className="font-mono text-[12px] text-text-3">/projects/</span>
                  <input
                    className="min-w-0 flex-1 bg-transparent py-2.5 pr-3 font-mono text-[12px] text-text outline-none"
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                    }}
                  />
                </span>
                {error("slug")}
              </Field>
            </div>
            <Field
              label="Short description"
              hint={<span className={cn(form.description.length > 160 && "text-[#F59E0B]")}>{form.description.length} / 160 recommended</span>}
            >
              <textarea
                className={cn(inputClass, "min-h-[84px] resize-y")}
                maxLength={1000}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
              />
              {error("description")}
            </Field>
            <div className="grid gap-3 md:grid-cols-[1fr_1fr_140px]">
              <Field label="Category">
                <input className={inputClass} list="project-categories" value={form.category} onChange={(e) => set("category", e.target.value)} />
                <datalist id="project-categories">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
              <Field label="Type" hint="optional">
                <input className={inputClass} placeholder="School profile website" value={form.type} onChange={(e) => set("type", e.target.value)} />
              </Field>
              <Field label="Sort order">
                <input className={inputClass} inputMode="numeric" value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value.replace(/\D/g, ""))} />
              </Field>
            </div>
          </Panel>

          <Panel title="Cover & gallery" sub="PNG, JPG or WebP · up to 5 MB · stored in Cloudflare R2">
            <input ref={coverInput} type="file" hidden accept="image/*" onChange={(e) => e.target.files && uploadCover(e.target.files)} />
            <div className="grid gap-3 md:grid-cols-[300px_1fr]">
              <div className="relative flex aspect-[5/3] flex-col justify-end overflow-hidden rounded-[12px] border border-border bg-bg p-2.5">
                {cover ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
                    <img src={cover} alt="" className="absolute inset-0 size-full object-cover object-top" />
                    <span className="relative flex items-center justify-between">
                      <span className="rounded-full bg-black/70 px-2 py-0.5 font-mono text-[10px] text-white">COVER</span>
                      <button type="button" aria-label="Remove cover" onClick={() => set("coverKey", null)} className="grid size-7 place-items-center rounded-full bg-black/70 text-white">
                        <X className="size-3.5" />
                      </button>
                    </span>
                  </>
                ) : (
                  <span className="m-auto font-mono text-[11px] text-text-3">No cover yet</span>
                )}
              </div>
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void uploadCover(e.dataTransfer.files);
                }}
                className="flex flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-border bg-bg p-6 text-center"
              >
                <UploadCloud className="size-6 text-text-3" />
                <p className="text-[13px] text-text-2">
                  {uploading ? "Uploading…" : "Drop images here or "}
                  {!uploading && (
                    <button type="button" onClick={() => coverInput.current?.click()} className="font-semibold text-accent">
                      browse
                    </button>
                  )}
                </p>
                <button type="button" onClick={() => setPicker("cover")} className="font-mono text-[11px] text-text-3 underline-offset-4 hover:underline">
                  or pick from Media Library
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {form.gallery.map((key) => (
                <span key={key} className="relative h-16 w-24 overflow-hidden rounded-[8px] border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
                  <img src={mediaUrl(key)!} alt="" className="size-full object-cover" />
                  <button
                    type="button"
                    aria-label="Remove from gallery"
                    onClick={() => set("gallery", form.gallery.filter((g) => g !== key))}
                    className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-black/70 text-white"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <button type="button" onClick={() => setPicker("gallery")} className="flex h-16 w-24 flex-col items-center justify-center gap-1 rounded-[8px] border border-dashed border-border text-[11px] text-text-3 hover:text-text-2">
                <ImagePlus className="size-4" /> Gallery
              </button>
            </div>
          </Panel>

          <Panel title="Tech stack & links">
            <div className={cn(inputClass, "flex flex-wrap items-center gap-1.5 py-2")}>
              {form.stacks.map((s) => (
                <span key={s} className="flex items-center gap-1.5 rounded-[7px] bg-surface-2 py-1 pr-1.5 pl-2.5 text-[12px] text-text">
                  {s}
                  <button type="button" aria-label={`Remove ${s}`} onClick={() => set("stacks", form.stacks.filter((x) => x !== s))} className="text-text-3 hover:text-text">
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <input
                value={stackDraft}
                onChange={(e) => setStackDraft(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === ",") && stackDraft.trim()) {
                    e.preventDefault();
                    if (!form.stacks.includes(stackDraft.trim())) set("stacks", [...form.stacks, stackDraft.trim()]);
                    setStackDraft("");
                  } else if (e.key === "Backspace" && !stackDraft && form.stacks.length) {
                    set("stacks", form.stacks.slice(0, -1));
                  }
                }}
                placeholder="Add tool…"
                className="min-w-[100px] flex-1 bg-transparent py-0.5 text-[13px] text-text outline-none placeholder:text-text-3"
              />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Website URL">
                <input className={inputClass} placeholder="https://" value={form.linkDemo} onChange={(e) => set("linkDemo", e.target.value)} />
                {error("linkDemo")}
              </Field>
              <Field label="Source code URL" hint="empty for private repo">
                <input className={inputClass} placeholder="https://github.com/…" value={form.linkGithub} onChange={(e) => set("linkGithub", e.target.value)} />
                {error("linkGithub")}
              </Field>
            </div>
          </Panel>

          <Panel title="Content" sub="Markdown — shown under the lead on the project page">
            <div className="overflow-hidden rounded-[12px] border border-border">
              <div className="flex items-center gap-0.5 bg-surface-2 px-2 py-1.5">
                {TOOLS.map(({ id, icon: Icon, label }) => (
                  <button key={id} type="button" aria-label={label} title={label} disabled={tab === "preview"} onClick={() => runTool(id)} className="grid size-8 place-items-center rounded-[8px] text-text-2 hover:bg-surface hover:text-text disabled:opacity-40">
                    <Icon className="size-4" />
                  </button>
                ))}
                <div className="ml-auto flex rounded-[8px] bg-bg p-0.5">
                  {(["write", "preview"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setTab(t)} className={cn("rounded-[6px] px-2.5 py-1 text-[12px] capitalize", tab === t ? "bg-surface-2 font-semibold text-text" : "text-text-3")}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              {tab === "write" ? (
                <textarea
                  ref={editor}
                  value={form.content}
                  onChange={(e) => set("content", e.target.value)}
                  placeholder={"## Overview\n\nWhat it is, who it's for, what you built…"}
                  className="block min-h-[260px] w-full resize-y bg-bg p-4 font-mono text-[13px] leading-[1.7] text-text outline-none placeholder:text-text-3"
                />
              ) : (
                <div className="min-h-[260px] bg-bg p-5">
                  {form.content ? <Markdown>{form.content}</Markdown> : <p className="text-[13px] text-text-3">Nothing to preview yet.</p>}
                </div>
              )}
            </div>
          </Panel>
        </div>

        <div className="flex flex-col gap-4">
          <Panel title="Publish">
            <Switch checked={form.isVisible} onChange={(v) => set("isVisible", v)} label="Visible on site" sub="Shown in /projects" />
            <Switch checked={form.isFeatured} onChange={(v) => set("isFeatured", v)} label="Featured" sub="Pinned first on Home and /projects" />
            {project && (
              <dl className="flex flex-col gap-2 border-t border-border pt-3 font-mono text-[11px]">
                {[
                  ["Created", project.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })],
                  ["Updated", savedAt ? since(savedAt) : "—"],
                  ["URL", `/projects/${saved.slug}`],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <dt className="text-text-3">{k}</dt>
                    <dd className="truncate text-text-2">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Panel>

          <Panel title="Card preview" sub="How it looks in the grid">
            <div className="aspect-[28/15] overflow-hidden rounded-[10px] border border-border bg-bg">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
              {cover && <img src={cover} alt="" className="size-full object-cover object-top" />}
            </div>
            <p className="font-display text-[18px] font-semibold text-text">{form.title || "Project title"}</p>
            <p className="line-clamp-3 text-[12px] leading-[1.5] text-text-2">{form.description || "Short description…"}</p>
          </Panel>

          {project && (
            <Panel danger title="Danger zone" sub="Deleting removes the project and its images permanently.">
              <AdminButton variant="danger" size="sm" icon={<Trash2 />} onClick={remove}>
                Delete project
              </AdminButton>
            </Panel>
          )}
        </div>
      </div>
      <MediaPicker open={picker !== null} onClose={() => setPicker(null)} onPick={pick} />
    </>
  );
};
