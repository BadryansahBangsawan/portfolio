"use client";

import { Copy, ExternalLink, GripVertical, Link2, MoreHorizontal, Plus, Search, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import {
  bulkProjectAction,
  copyProject,
  removeProject,
  saveProjectOrder,
  setProjectFlags,
} from "@/app/admin/(panel)/projects/actions";
import { confirmDialog } from "@/components/admin/confirm";
import { toast, toastResult } from "@/components/admin/toast";
import { AdminButton, EmptyState, PageHeader, Switch, inputClass } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { moveTo } from "@/lib/reorder";
import type { AdminProject, ProjectFilter } from "@/server/admin/projects";

type Counts = Record<ProjectFilter, number> & { categories: string[] };

const TABS: { id: ProjectFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "visible", label: "Visible" },
  { id: "hidden", label: "Hidden" },
  { id: "featured", label: "Featured" },
  { id: "drafts", label: "Drafts" },
];

const ago = (d: Date) => {
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  if (s < 604_800) return `${Math.round(s / 86_400)} days ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

export const ProjectsTable = ({
  projects,
  counts,
  filter,
  query,
  category,
  sort,
}: {
  projects: AdminProject[];
  counts: Counts;
  filter: ProjectFilter;
  query: string;
  category: string;
  sort: string;
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [rows, setRows] = useState(projects);
  const [selected, setSelected] = useState<number[]>([]);
  const [menu, setMenu] = useState<number | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const canReorder = sort === "order" && filter === "all" && !query && !category;

  // Server refreshes hand us new rows; reset local (optimistic) state then.
  const [source, setSource] = useState(projects);
  if (source !== projects) {
    setSource(projects);
    setRows(projects);
  }
  useEffect(() => {
    if (menu === null) return;
    const close = (e: PointerEvent) => !(e.target as HTMLElement).closest("[data-menu]") && setMenu(null);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menu]);

  const navigate = (next: Record<string, string | null>) => {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    startTransition(() => router.replace(`${pathname}?${sp}`));
  };

  const flag = async (p: AdminProject, flags: { isVisible?: boolean; isFeatured?: boolean }) => {
    setRows((r) => r.map((x) => (x.id === p.id ? { ...x, ...flags } : x)));
    const res = await setProjectFlags(p.id, flags, p.title);
    if (!res.ok) {
      toast(res.error, "error");
      setRows(projects);
    }
    router.refresh();
  };

  const bulk = async (action: "show" | "hide" | "feature" | "delete") => {
    if (action === "delete" && !(await confirmDialog({ title: `Delete ${selected.length} projects?`, body: "This also removes their images (unless used elsewhere)." }))) return;
    if (toastResult(await bulkProjectAction(selected, action), `Updated ${selected.length} projects`)) {
      setSelected([]);
      router.refresh();
    }
  };

  const remove = async (p: AdminProject) => {
    setMenu(null);
    if (!(await confirmDialog({ title: `Delete “${p.title}”?`, body: "Deleting removes the project and its images permanently." }))) return;
    if (toastResult(await removeProject(p.id), "Project deleted")) router.refresh();
  };

  const drop = async (targetId: number) => {
    if (dragId === null || dragId === targetId) return;
    const next = moveTo(rows, rows.findIndex((r) => r.id === dragId), rows.findIndex((r) => r.id === targetId));
    setRows(next);
    setDragId(null);
    toastResult(await saveProjectOrder(next.map((r) => r.id)), "Order saved");
  };

  const allChecked = rows.length > 0 && selected.length === rows.length;

  return (
    <>
      <PageHeader
        title="Projects"
        sub="Create, edit, reorder, and publish projects shown on /projects."
        actions={
          <Link href="/admin/projects/new" className="flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-[14px] font-semibold text-on-accent hover:brightness-110">
            New project <Plus className="size-4" />
          </Link>
        }
      />

      <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center">
        <div className="flex overflow-x-auto rounded-[10px] border border-border bg-surface p-[3px]">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => navigate({ filter: t.id === "all" ? null : t.id })}
              className={cn("flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] whitespace-nowrap", filter === t.id ? "bg-surface-2 font-semibold text-text" : "text-text-2")}
            >
              {t.label} {t.id !== "all" && <span className="font-mono text-[11px] text-text-3">{counts[t.id]}</span>}
            </button>
          ))}
        </div>
        <div className="flex flex-1 flex-wrap gap-2.5 xl:justify-end">
          <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-[10px] border border-border bg-surface px-3 py-2 xl:max-w-[280px]">
            <Search className="size-[15px] text-text-3" />
            <input
              defaultValue={query}
              placeholder="Search by title or slug"
              onKeyDown={(e) => e.key === "Enter" && navigate({ q: e.currentTarget.value || null })}
              className="w-full bg-transparent text-[13px] text-text outline-none placeholder:text-text-3"
            />
          </label>
          <select value={category} onChange={(e) => navigate({ category: e.target.value || null })} className={cn(inputClass, "w-auto py-2")}>
            <option value="">Category: All</option>
            {counts.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select value={sort} onChange={(e) => navigate({ sort: e.target.value === "order" ? null : e.target.value })} className={cn(inputClass, "w-auto py-2")}>
            <option value="order">Sort: Order</option>
            <option value="updated">Sort: Updated</option>
            <option value="title">Sort: Title</option>
          </select>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-accent/40 bg-accent-soft px-3 py-2">
          <span className="mr-2 text-[13px] font-semibold text-text">{selected.length} selected</span>
          <AdminButton size="sm" onClick={() => bulk("show")}>Show</AdminButton>
          <AdminButton size="sm" onClick={() => bulk("hide")}>Hide</AdminButton>
          <AdminButton size="sm" onClick={() => bulk("feature")}>Feature</AdminButton>
          <AdminButton size="sm" variant="danger" onClick={() => bulk("delete")}>Delete</AdminButton>
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState title="No projects match">Try another filter, or create a new project.</EmptyState>
      ) : (
        <div className={cn("overflow-x-auto rounded-[16px] border border-border bg-surface", pending && "opacity-70")}>
          <table className="w-full min-w-[860px] text-left">
            <thead>
              <tr className="border-b border-border font-mono text-[10px] tracking-[1px] text-text-3 uppercase">
                <th className="w-10 py-3 pl-4">
                  <input type="checkbox" aria-label="Select all" checked={allChecked} onChange={() => setSelected(allChecked ? [] : rows.map((r) => r.id))} className="accent-[var(--accent)]" />
                </th>
                <th className="py-3">Project</th>
                <th className="py-3">Category</th>
                <th className="py-3">Stack</th>
                <th className="py-3">Visible</th>
                <th className="py-3">Featured</th>
                <th className="py-3">Updated</th>
                <th className="w-12 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr
                  key={p.id}
                  draggable={canReorder}
                  onDragStart={() => setDragId(p.id)}
                  onDragOver={(e) => canReorder && e.preventDefault()}
                  onDrop={() => drop(p.id)}
                  className={cn("border-b border-border last:border-0 hover:bg-surface-2/40", dragId === p.id && "opacity-50")}
                >
                  <td className="py-3 pl-4">
                    <input
                      type="checkbox"
                      aria-label={`Select ${p.title}`}
                      checked={selected.includes(p.id)}
                      onChange={() => setSelected((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))}
                      className="accent-[var(--accent)]"
                    />
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      {canReorder && <GripVertical className="size-4 shrink-0 cursor-grab text-text-3" />}
                      <span className="block h-10 w-16 shrink-0 overflow-hidden rounded-[8px] border border-border bg-bg">
                        {p.cover && (
                          // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail
                          <img src={p.cover} alt="" className="size-full object-cover object-top" />
                        )}
                      </span>
                      <Link href={`/admin/projects/${p.id}`} className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold text-text hover:text-accent">{p.title}</span>
                        <span className="block truncate font-mono text-[11px] text-text-3">/projects/{p.slug}</span>
                      </Link>
                      {p.isDraft && <span className="rounded-full bg-[#F59E0B1f] px-2 py-0.5 font-mono text-[10px] text-[#F59E0B]">DRAFT</span>}
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-[13px] text-text-2">{p.category}</td>
                  <td className="max-w-[180px] truncate py-3 pr-4 font-mono text-[11px] text-text-3">{p.stacks.slice(0, 3).join(" · ")}</td>
                  <td className="py-3 pr-4">
                    <Switch checked={p.isVisible} onChange={(v) => flag(p, { isVisible: v })} />
                  </td>
                  <td className="py-3 pr-4">
                    <button type="button" aria-label={p.isFeatured ? "Unfeature" : "Feature"} onClick={() => flag(p, { isFeatured: !p.isFeatured })}>
                      <Star className={cn("size-[18px]", p.isFeatured ? "fill-accent text-accent" : "text-text-3 hover:text-text-2")} />
                    </button>
                  </td>
                  <td className="py-3 pr-4 font-mono text-[11px] text-text-3">{ago(p.updatedAt)}</td>
                  <td className="relative py-3 pr-3" data-menu="">
                    <button type="button" aria-label="More" onClick={() => setMenu(menu === p.id ? null : p.id)} className="grid size-8 place-items-center rounded-[8px] text-text-2 hover:bg-surface-2">
                      <MoreHorizontal className="size-4" />
                    </button>
                    {menu === p.id && (
                      <div className="absolute top-11 right-3 z-20 w-48 rounded-[12px] border border-border bg-surface p-1 shadow-[0_16px_40px_#00000066]">
                        {[
                          { icon: ExternalLink, label: "View on site", run: () => window.open(`/en/projects/${p.slug}`, "_blank") },
                          {
                            icon: Copy,
                            label: "Duplicate",
                            run: async () => {
                              const res = await copyProject(p.id);
                              if (toastResult(res, "Duplicated") && res.ok) router.push(`/admin/projects/${res.data}`);
                            },
                          },
                          {
                            icon: Link2,
                            label: "Copy URL",
                            run: async () => {
                              await navigator.clipboard.writeText(`${location.origin}/en/projects/${p.slug}`);
                              toast("URL copied");
                            },
                          },
                          { icon: Star, label: p.isFeatured ? "Remove featured" : "Mark featured", run: () => flag(p, { isFeatured: !p.isFeatured }) },
                        ].map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => {
                              setMenu(null);
                              void item.run();
                            }}
                            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] text-text hover:bg-surface-2"
                          >
                            <item.icon className="size-4 text-text-2" /> {item.label}
                          </button>
                        ))}
                        <button type="button" onClick={() => remove(p)} className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] text-[#EF4444] hover:bg-[#EF44441a]">
                          <Trash2 className="size-4" /> Delete…
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="font-mono text-[11px] text-text-3">
        Showing {rows.length} of {counts.all} projects{canReorder ? " · drag rows to change order on the site" : ""}
      </p>
    </>
  );
};
