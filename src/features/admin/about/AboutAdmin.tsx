"use client";

import { Briefcase, FileText, GraduationCap, GripVertical, Plus, Trash2, Upload } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

import {
  deleteCareerAction,
  deleteEducationAction,
  reorderAboutAction,
  saveCareerAction,
  saveEducationAction,
  saveFilesAction,
  saveStoryAction,
} from "@/app/admin/(panel)/about/actions";
import { confirmDialog } from "@/components/admin/confirm";
import { fieldErrors } from "@/components/admin/errors";
import { ListEditor } from "@/components/admin/ListEditor";
import { toast, toastResult } from "@/components/admin/toast";
import { AdminButton, Badge, EmptyState, Field, PageHeader, Panel, Switch, inputClass } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { mediaUrl } from "@/lib/media";
import { moveTo } from "@/lib/reorder";
import type { AboutAdmin as AboutData } from "@/server/admin/about";

import { uploadFiles } from "../media/upload";

type Tab = "story" | "career" | "education" | "files";
type Lang = "en" | "id";
type Career = AboutData["careers"][number];
type Education = AboutData["education"][number];

const TABS: { id: Tab; label: string }[] = [
  { id: "story", label: "Story" },
  { id: "career", label: "Career" },
  { id: "education", label: "Education" },
  { id: "files", label: "Files" },
];

const LangToggle = ({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) => (
  <div className="flex rounded-[9px] border border-border bg-bg p-[3px]">
    {(["en", "id"] as const).map((l) => (
      <button key={l} type="button" onClick={() => onChange(l)} className={cn("rounded-[7px] px-2.5 py-1 font-mono text-[11px] uppercase", l === lang ? "bg-surface-2 text-text" : "text-text-3")}>
        {l}
      </button>
    ))}
  </div>
);

/** Upload a logo into /logos and hand back its key. */
const LogoField = ({ value, onChange }: { value: string | null; onChange: (key: string | null) => void }) => {
  const input = useRef<HTMLInputElement>(null);
  const url = mediaUrl(value);
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-14 place-items-center overflow-hidden rounded-[14px] border border-border bg-bg">
        {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
        {url ? <img src={url} alt="" className="size-full object-cover" /> : <Briefcase className="size-5 text-text-3" />}
      </span>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/*"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const [item] = await uploadFiles([file], "logos");
            onChange(item.key);
          } catch (error) {
            toast((error as Error).message, "error");
          }
        }}
      />
      <AdminButton size="sm" icon={<Upload />} onClick={() => input.current?.click()}>
        {url ? "Replace logo" : "Upload logo"}
      </AdminButton>
      {url && (
        <AdminButton size="sm" variant="subtle" onClick={() => onChange(null)}>
          Remove
        </AdminButton>
      )}
    </div>
  );
};

/* ───────────── Story ───────────── */

const StoryTab = ({ story, lang }: { story: AboutData["story"]; lang: Lang }) => {
  const router = useRouter();
  const [drafts, setDrafts] = useState(story);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    const ok = toastResult(await saveStoryAction(lang, drafts[lang].map((p) => p.trim()).filter(Boolean)), `${lang.toUpperCase()} story saved`);
    setSaving(false);
    if (ok) router.refresh();
  };
  return (
    <Panel
      title={`Story · ${lang.toUpperCase()}`}
      sub="The first paragraph is shown large as the lead. The signature is added automatically."
      actions={
        <AdminButton variant="primary" loading={saving} onClick={save}>
          Save story
        </AdminButton>
      }
    >
      <ListEditor items={drafts[lang]} onChange={(items) => setDrafts((d) => ({ ...d, [lang]: items }))} multiline addLabel="Add paragraph" placeholder="Write a paragraph…" />
      <p className="font-mono text-[11px] text-text-3">
        EN {drafts.en.length} · ID {drafts.id.length}
        {drafts.en.length !== drafts.id.length && " — the two languages have a different number of paragraphs"}
      </p>
    </Panel>
  );
};

/* ───────────── Career ───────────── */

const emptyCareer = {
  positionEn: "",
  positionId: "",
  company: "",
  industryEn: "",
  industryId: "",
  employmentTypeEn: "Internship",
  employmentTypeId: "Magang",
  workMode: "Remote",
  locationEn: "",
  locationId: "",
  startDate: "",
  endDate: "" as string | null,
  link: "",
  logoKey: null as string | null,
  responsibilitiesEn: [] as string[],
  responsibilitiesId: [] as string[],
  lessonsEn: [] as string[],
  lessonsId: [] as string[],
  impactEn: [] as string[],
  impactId: [] as string[],
  isVisible: true,
};
type CareerForm = typeof emptyCareer;

const careerToForm = (c: Career): CareerForm => ({
  ...emptyCareer,
  ...c,
  industryEn: c.industryEn ?? "",
  industryId: c.industryId ?? "",
  link: c.link ?? "",
});

/** Drag-and-drop order for the career/education cards; saved on drop. */
const useReorder = (kind: "careers" | "education", ids: number[]) => {
  const router = useRouter();
  const [dragged, setDragged] = useState<number | null>(null);
  return (id: number) => ({
    draggable: true,
    onDragStart: () => setDragged(id),
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDragEnd: () => setDragged(null),
    onDrop: async () => {
      if (dragged === null || dragged === id) return;
      const next = moveTo(ids, ids.indexOf(dragged), ids.indexOf(id));
      setDragged(null);
      if (toastResult(await reorderAboutAction(kind, next), "Order saved")) router.refresh();
    },
    "data-dragging": dragged === id || undefined,
  });
};

const CareerTab = ({ careers, lang, startNew }: { careers: Career[]; lang: Lang; startNew: boolean }) => {
  const router = useRouter();
  const [selected, setSelected] = useState<number | "new" | null>(startNew ? "new" : (careers[0]?.id ?? null));
  const [form, setForm] = useState<CareerForm>(() => {
    const first = careers.find((c) => c.id === selected);
    return first ? careerToForm(first) : emptyCareer;
  });
  const [list, setList] = useState<"responsibilities" | "lessons" | "impact">("responsibilities");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const open = (id: number | "new") => {
    setSelected(id);
    setErrors({});
    const c = careers.find((x) => x.id === id);
    setForm(c ? careerToForm(c) : emptyCareer);
  };
  const set = <K extends keyof CareerForm>(k: K, v: CareerForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const listKey = `${list}${lang === "en" ? "En" : "Id"}` as "responsibilitiesEn";

  const save = async () => {
    setSaving(true);
    const res = await saveCareerAction(typeof selected === "number" ? selected : null, {
      ...form,
      industryEn: form.industryEn || null,
      industryId: form.industryId || null,
      endDate: form.endDate || null,
      responsibilitiesEn: form.responsibilitiesEn.filter(Boolean),
      responsibilitiesId: form.responsibilitiesId.filter(Boolean),
      lessonsEn: form.lessonsEn.filter(Boolean),
      lessonsId: form.lessonsId.filter(Boolean),
      impactEn: form.impactEn.filter(Boolean),
      impactId: form.impactId.filter(Boolean),
    });
    setSaving(false);
    if (!res.ok) {
      setErrors(fieldErrors(res.error) ?? {});
      toast(fieldErrors(res.error) ? "Please fix the highlighted fields" : res.error, "error");
      return;
    }
    toast("Career saved");
    setErrors({});
    if (selected === "new" && res.data) setSelected(res.data);
    router.refresh();
  };

  const remove = async () => {
    if (typeof selected !== "number" || !(await confirmDialog({ title: "Delete this career entry?" }))) return;
    if (toastResult(await deleteCareerAction(selected), "Career entry deleted")) {
      setSelected(null);
      router.refresh();
    }
  };

  const drag = useReorder("careers", careers.map((c) => c.id));
  const err = (k: string) => errors[k] && <span className="text-[11px] text-[#EF4444]">{errors[k]}</span>;
  // A language is "complete" when its texts exist and its bullet lists match the other's length.
  const both = (c: Career) => {
    const same = (["responsibilities", "lessons", "impact"] as const).every((k) => c[`${k}En`].length === c[`${k}Id`].length);
    return [!!(c.positionEn && c.locationEn), !!(c.positionId && c.locationId) && same];
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="flex flex-col gap-3">
        {careers.map((c) => {
          const [en, id] = both(c);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => open(c.id)}
              {...drag(c.id)}
              className={cn(
                "flex items-start gap-3 rounded-[16px] border p-4 text-left data-dragging:opacity-50",
                selected === c.id ? "border-accent bg-surface-2" : "border-border bg-surface hover:border-text-3",
              )}
            >
              <GripVertical className="mt-3 size-4 shrink-0 cursor-grab text-text-3" />
              <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-[10px] border border-border bg-bg">
                {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
                {c.logo ? <img src={c.logo} alt="" className="size-full object-cover" /> : <Briefcase className="size-4 text-text-3" />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[14px] font-semibold text-text">{lang === "en" ? c.positionEn : c.positionId}</span>
                <span className="truncate text-[12px] text-text-2">
                  {c.company} · {c.workMode} · {lang === "en" ? c.employmentTypeEn : c.employmentTypeId}
                </span>
                <span className="font-mono text-[11px] text-text-3">
                  {c.startDate} — {c.endDate ?? "Present"}
                </span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <Badge tone={en ? "green" : "amber"}>EN {en ? "✓" : "!"}</Badge>
                <Badge tone={id ? "green" : "amber"}>ID {id ? "✓" : "!"}</Badge>
                {!c.isVisible && <Badge>Hidden</Badge>}
              </span>
            </button>
          );
        })}
        <button type="button" onClick={() => open("new")} className="flex items-center justify-center gap-2 rounded-[16px] border border-dashed border-border p-4 text-[13px] text-text-2 hover:text-accent">
          <Plus className="size-4" /> Add career entry
        </button>
      </div>

      {selected !== null && (
        <Panel
          title={selected === "new" ? "New career" : "Edit career"}
          actions={
            <>
              {typeof selected === "number" && <AdminButton size="sm" variant="danger" icon={<Trash2 />} onClick={remove} aria-label="Delete" />}
              <AdminButton variant="primary" loading={saving} onClick={save}>
                Save career
              </AdminButton>
            </>
          }
        >
          <LogoField value={form.logoKey} onChange={(k) => set("logoKey", k)} />
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Position (EN)">
              <input className={inputClass} value={form.positionEn} onChange={(e) => set("positionEn", e.target.value)} />
              {err("positionEn")}
            </Field>
            <Field label="Position (ID)">
              <input className={inputClass} value={form.positionId} onChange={(e) => set("positionId", e.target.value)} />
              {err("positionId")}
            </Field>
            <Field label="Company">
              <input className={inputClass} value={form.company} onChange={(e) => set("company", e.target.value)} />
              {err("company")}
            </Field>
            <Field label={`Industry (${lang.toUpperCase()})`}>
              <input className={inputClass} value={lang === "en" ? form.industryEn : form.industryId} onChange={(e) => set(lang === "en" ? "industryEn" : "industryId", e.target.value)} />
            </Field>
            <Field label={`Type (${lang.toUpperCase()})`}>
              <input className={inputClass} value={lang === "en" ? form.employmentTypeEn : form.employmentTypeId} onChange={(e) => set(lang === "en" ? "employmentTypeEn" : "employmentTypeId", e.target.value)} />
            </Field>
            <Field label="Work mode">
              <select className={inputClass} value={form.workMode} onChange={(e) => set("workMode", e.target.value)}>
                {["Remote", "Hybrid", "Onsite"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </Field>
            <Field label={`Location (${lang.toUpperCase()})`}>
              <input className={inputClass} value={lang === "en" ? form.locationEn : form.locationId} onChange={(e) => set(lang === "en" ? "locationEn" : "locationId", e.target.value)} />
              {err(lang === "en" ? "locationEn" : "locationId")}
            </Field>
            <Field label="Company link" hint="optional">
              <input className={inputClass} placeholder="https://" value={form.link} onChange={(e) => set("link", e.target.value)} />
              {err("link")}
            </Field>
            <Field label="Start">
              <input type="month" className={inputClass} value={form.startDate.slice(0, 7)} onChange={(e) => set("startDate", e.target.value)} />
              {err("startDate")}
            </Field>
            <Field label="End">
              <span className="flex items-center gap-3">
                <input type="month" disabled={form.endDate === null} className={inputClass} value={form.endDate?.slice(0, 7) ?? ""} onChange={(e) => set("endDate", e.target.value)} />
                <label className="flex shrink-0 items-center gap-1.5 text-[12px] text-text-2">
                  <input type="checkbox" className="accent-[var(--accent)]" checked={form.endDate === null} onChange={(e) => set("endDate", e.target.checked ? null : "")} />
                  Present
                </label>
              </span>
            </Field>
          </div>
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex rounded-[9px] border border-border bg-bg p-[3px]">
                {(["responsibilities", "lessons", "impact"] as const).map((l) => (
                  <button key={l} type="button" onClick={() => setList(l)} className={cn("rounded-[7px] px-2.5 py-1 text-[12px] capitalize", list === l ? "bg-surface-2 font-semibold text-text" : "text-text-3")}>
                    {l}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[11px] text-text-3">
                {form[listKey].length} items · {lang.toUpperCase()}
              </span>
            </div>
            <ListEditor items={form[listKey]} onChange={(items) => set(listKey, items)} placeholder="One bullet…" />
          </div>
          <Switch checked={form.isVisible} onChange={(v) => set("isVisible", v)} label="Visible on About" />
        </Panel>
      )}
    </div>
  );
};

/* ───────────── Education ───────────── */

const emptyEducation = {
  school: "",
  majorEn: "",
  majorId: "",
  degreeEn: "",
  degreeId: "",
  locationEn: "",
  locationId: "",
  gpa: "",
  startYear: new Date().getFullYear(),
  endYear: null as number | null,
  link: "",
  logoKey: null as string | null,
  isVisible: true,
};
type EducationForm = typeof emptyEducation;

const EducationTab = ({ education, lang, startNew }: { education: Education[]; lang: Lang; startNew: boolean }) => {
  const router = useRouter();
  const [selected, setSelected] = useState<number | "new" | null>(startNew ? "new" : (education[0]?.id ?? null));
  const toForm = (e?: Education): EducationForm => (e ? { ...emptyEducation, ...e, gpa: e.gpa ?? "", link: e.link ?? "" } : emptyEducation);
  const [form, setForm] = useState<EducationForm>(toForm(education.find((e) => e.id === selected)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof EducationForm>(k: K, v: EducationForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const open = (id: number | "new") => {
    setSelected(id);
    setErrors({});
    setForm(toForm(education.find((e) => e.id === id)));
  };
  const save = async () => {
    setSaving(true);
    const res = await saveEducationAction(typeof selected === "number" ? selected : null, { ...form, gpa: form.gpa || null });
    setSaving(false);
    if (!res.ok) {
      setErrors(fieldErrors(res.error) ?? {});
      toast(fieldErrors(res.error) ? "Please fix the highlighted fields" : res.error, "error");
      return;
    }
    toast("Education saved");
    if (selected === "new" && res.data) setSelected(res.data);
    router.refresh();
  };
  const remove = async () => {
    if (typeof selected !== "number" || !(await confirmDialog({ title: "Delete this education entry?" }))) return;
    if (toastResult(await deleteEducationAction(selected), "Education entry deleted")) {
      setSelected(null);
      router.refresh();
    }
  };
  const drag = useReorder("education", education.map((e) => e.id));
  const err = (k: string) => errors[k] && <span className="text-[11px] text-[#EF4444]">{errors[k]}</span>;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="flex flex-col gap-3">
        {education.length === 0 && <EmptyState icon={<GraduationCap />} title="No education entries yet" />}
        {education.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => open(e.id)}
            {...drag(e.id)}
            className={cn(
              "flex items-center gap-3 rounded-[16px] border p-4 text-left data-dragging:opacity-50",
              selected === e.id ? "border-accent bg-surface-2" : "border-border bg-surface hover:border-text-3",
            )}
          >
            <GripVertical className="size-4 shrink-0 cursor-grab text-text-3" />
            <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-[10px] border border-border bg-bg">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
              {e.logo ? <img src={e.logo} alt="" className="size-full object-cover" /> : <GraduationCap className="size-4 text-accent" />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-[14px] font-semibold text-text">{e.school}</span>
              <span className="truncate text-[12px] text-text-2">
                {lang === "en" ? e.majorEn : e.majorId} · {lang === "en" ? e.degreeEn : e.degreeId}
              </span>
            </span>
            <span className="font-mono text-[11px] text-text-3">
              {e.startYear} — {e.endYear ?? "Present"}
            </span>
          </button>
        ))}
        <button type="button" onClick={() => open("new")} className="flex items-center justify-center gap-2 rounded-[16px] border border-dashed border-border p-4 text-[13px] text-text-2 hover:text-accent">
          <Plus className="size-4" /> Add education
        </button>
      </div>
      {selected !== null && (
        <Panel
          title={selected === "new" ? "New education" : "Edit education"}
          actions={
            <>
              {typeof selected === "number" && <AdminButton size="sm" variant="danger" icon={<Trash2 />} onClick={remove} aria-label="Delete" />}
              <AdminButton variant="primary" loading={saving} onClick={save}>
                Save education
              </AdminButton>
            </>
          }
        >
          <LogoField value={form.logoKey} onChange={(k) => set("logoKey", k)} />
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="School" className="md:col-span-2">
              <input className={inputClass} value={form.school} onChange={(e) => set("school", e.target.value)} />
              {err("school")}
            </Field>
            {(["major", "degree", "location"] as const).map((k) => (
              <div key={k} className="contents">
                <Field label={`${k[0].toUpperCase()}${k.slice(1)} (EN)`}>
                  <input className={inputClass} value={form[`${k}En`]} onChange={(e) => set(`${k}En`, e.target.value)} />
                  {err(`${k}En`)}
                </Field>
                <Field label={`${k[0].toUpperCase()}${k.slice(1)} (ID)`}>
                  <input className={inputClass} value={form[`${k}Id`]} onChange={(e) => set(`${k}Id`, e.target.value)} />
                  {err(`${k}Id`)}
                </Field>
              </div>
            ))}
            <Field label="Start year">
              <input className={inputClass} inputMode="numeric" value={form.startYear} onChange={(e) => set("startYear", Number(e.target.value.replace(/\D/g, "")) || 0)} />
              {err("startYear")}
            </Field>
            <Field label="End year" hint="empty = present">
              <input className={inputClass} inputMode="numeric" value={form.endYear ?? ""} onChange={(e) => set("endYear", e.target.value ? Number(e.target.value.replace(/\D/g, "")) : null)} />
            </Field>
            <Field label="GPA" hint="optional">
              <input className={inputClass} value={form.gpa} onChange={(e) => set("gpa", e.target.value)} />
            </Field>
            <Field label="Website" hint="optional">
              <input className={inputClass} placeholder="https://" value={form.link} onChange={(e) => set("link", e.target.value)} />
              {err("link")}
            </Field>
          </div>
          <Switch checked={form.isVisible} onChange={(v) => set("isVisible", v)} label="Visible on About" />
        </Panel>
      )}
    </div>
  );
};

/* ───────────── Files ───────────── */

const FilesTab = ({ files }: { files: { resumeUrl: string | null; portfolioUrl: string | null } }) => {
  const router = useRouter();
  const [resume, setResume] = useState(files.resumeUrl ?? "");
  const [portfolio, setPortfolio] = useState(files.portfolioUrl ?? "");
  const [saving, setSaving] = useState(false);
  const upload = async (file: File, setter: (v: string) => void) => {
    try {
      const [item] = await uploadFiles([file], "files");
      setter(item.url);
      toast(`${item.filename} uploaded — save to use it`);
    } catch (error) {
      toast((error as Error).message, "error");
    }
  };
  const row = (label: string, value: string, setter: (v: string) => void) => (
    <Field label={label} hint="URL or uploaded PDF">
      <span className="flex gap-2">
        <input className={inputClass} placeholder="https://… or /media/files/…" value={value} onChange={(e) => setter(e.target.value)} />
        <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-[10px] border border-border bg-surface px-3 text-[13px] font-semibold text-text hover:bg-surface-2">
          <FileText className="size-4 text-text-2" /> Upload PDF
          <input type="file" hidden accept="application/pdf" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], setter)} />
        </label>
      </span>
    </Field>
  );
  return (
    <Panel
      title="Downloads"
      sub="Buttons in the About header and resume card. Leave empty to hide a button."
      actions={
        <AdminButton
          variant="primary"
          loading={saving}
          onClick={async () => {
            setSaving(true);
            if (toastResult(await saveFilesAction(resume.trim() || null, portfolio.trim() || null), "Downloads saved")) router.refresh();
            setSaving(false);
          }}
        >
          Save
        </AdminButton>
      }
    >
      {row("Resume", resume, setResume)}
      {row("Portfolio PDF", portfolio, setPortfolio)}
    </Panel>
  );
};

export const AboutAdmin = ({ data, files }: { data: AboutData; files: { resumeUrl: string | null; portfolioUrl: string | null } }) => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "career") as Tab;
  const [lang, setLang] = useState<Lang>("en");

  const startNew = params.get("new") === "1";
  const go = (next: Tab, isNew = false) => router.replace(`${pathname}?tab=${next}${isNew ? "&new=1" : ""}`, { scroll: false });
  const addLabel = tab === "education" ? "Add education" : "Add career";

  return (
    <>
      <PageHeader
        title="About"
        sub="Story, career, education, and downloadable files — in English and Bahasa Indonesia."
        actions={
          (tab === "career" || tab === "education") && (
            <AdminButton variant="primary" icon={<Plus />} onClick={() => go(tab, true)}>
              {addLabel}
            </AdminButton>
          )
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-[10px] border border-border bg-surface p-[3px]">
          {TABS.map((t) => (
            <button key={t.id} type="button" onClick={() => go(t.id)} className={cn("rounded-[8px] px-3 py-1.5 text-[13px]", tab === t.id ? "bg-surface-2 font-semibold text-text" : "text-text-2")}>
              {t.label}
            </button>
          ))}
        </div>
        {tab !== "files" && <LangToggle lang={lang} onChange={setLang} />}
      </div>
      {tab === "story" && <StoryTab story={data.story} lang={lang} />}
      {/* The key remounts a tab when "Add …" switches it to a blank entry. */}
      {tab === "career" && <CareerTab key={startNew ? "new" : "list"} careers={data.careers} lang={lang} startNew={startNew} />}
      {tab === "education" && <EducationTab key={startNew ? "new" : "list"} education={data.education} lang={lang} startNew={startNew} />}
      {tab === "files" && <FilesTab files={files} />}
    </>
  );
};
