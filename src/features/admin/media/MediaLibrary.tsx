"use client";

import { CloudUpload, Copy, FileText, RefreshCw, Search, Trash2, Upload } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { removeMedia, saveAltText } from "@/app/admin/(panel)/media/actions";
import { confirmDialog } from "@/components/admin/confirm";
import { toast, toastResult } from "@/components/admin/toast";
import { AdminButton, EmptyState, inputClass, PageHeader } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import type { MediaFolder, MediaItem } from "@/server/admin/media";

import { formatBytes, uploadFiles } from "./upload";

const FOLDERS: { id: MediaFolder | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "projects", label: "Projects" },
  { id: "logos", label: "Logos" },
  { id: "files", label: "Files" },
  { id: "other", label: "Other" },
];

const isImage = (m: { contentType: string }) => m.contentType.startsWith("image/");

export const MediaLibrary = ({
  items,
  counts,
  folder,
  query,
  totalSize,
}: {
  items: MediaItem[];
  counts: Record<string, number>;
  folder: MediaFolder | "all";
  query: string;
  totalSize: number;
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [selectedId, setSelectedId] = useState<number | null>(items[0]?.id ?? null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();
  const picker = useRef<HTMLInputElement>(null);
  const replacer = useRef<HTMLInputElement>(null);
  const selected = items.find((m) => m.id === selectedId) ?? items[0] ?? null;
  const target: MediaFolder = folder === "all" ? "other" : folder;

  const navigate = (next: Record<string, string | null>) => {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    startTransition(() => router.replace(`${pathname}?${sp}`));
  };

  const upload = async (files: FileList | File[]) => {
    if (!files.length) return;
    setBusy(true);
    try {
      const uploaded = await uploadFiles(files, target);
      toast(`Uploaded ${uploaded.length === 1 ? uploaded[0].filename : `${uploaded.length} files`}`);
      router.refresh();
      setSelectedId(uploaded[0].id);
    } catch (error) {
      toast((error as Error).message, "error");
    } finally {
      setBusy(false);
      setDragging(false);
    }
  };

  const replace = async (file: File) => {
    if (!selected) return;
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`/api/admin/media/${selected.id}`, { method: "POST", body: form });
    const data = (await res.json()) as { error?: string };
    toastResult({ ok: res.ok, error: data.error }, "File replaced");
    router.refresh();
  };

  const remove = async () => {
    if (!selected) return;
    const used = selected.usedIn.length > 0;
    const ok = await confirmDialog({
      title: `Delete ${selected.filename}?`,
      body: used ? `It is still used in: ${selected.usedIn.join(", ")}. Those places will show a broken image.` : "This permanently removes the file from R2.",
      confirm: used ? "Delete anyway" : "Delete",
    });
    if (!ok) return;
    if (toastResult(await removeMedia(selected.id, used), "File deleted")) {
      setSelectedId(null);
      router.refresh();
    }
  };

  return (
    <>
      <PageHeader
        title="Media Library"
        sub={`All images and files used across the site · Cloudflare R2 · ${formatBytes(totalSize)} used`}
        actions={
          <AdminButton variant="primary" loading={busy} icon={<Upload />} onClick={() => picker.current?.click()}>
            Upload
          </AdminButton>
        }
      />
      <input ref={picker} type="file" multiple hidden accept="image/*,application/pdf" onChange={(e) => e.target.files && upload(e.target.files)} />
      <input ref={replacer} type="file" hidden accept="image/*,application/pdf" onChange={(e) => e.target.files?.[0] && replace(e.target.files[0])} />

      <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
        <div className="flex overflow-x-auto rounded-[10px] border border-border bg-surface p-[3px]">
          {FOLDERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => navigate({ folder: f.id === "all" ? null : f.id })}
              className={cn("flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] whitespace-nowrap", folder === f.id ? "bg-surface-2 font-semibold text-text" : "text-text-2")}
            >
              {f.label} <span className="font-mono text-[11px] text-text-3">{counts[f.id] ?? 0}</span>
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 rounded-[10px] border border-border bg-surface px-3 py-2 md:ml-auto md:w-60">
          <Search className="size-[15px] text-text-3" />
          <input
            defaultValue={query}
            placeholder="Search files"
            onKeyDown={(e) => e.key === "Enter" && navigate({ q: e.currentTarget.value || null })}
            onBlur={(e) => e.currentTarget.value !== query && navigate({ q: e.currentTarget.value || null })}
            className="w-full bg-transparent text-[13px] text-text outline-none placeholder:text-text-3"
          />
        </label>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div
          className="flex flex-col gap-3.5"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            void upload(e.dataTransfer.files);
          }}
        >
          <button
            type="button"
            onClick={() => picker.current?.click()}
            className={cn(
              "flex h-24 items-center justify-center gap-3 rounded-[14px] border text-[14px] font-medium transition-colors",
              dragging ? "border-accent bg-accent-soft text-accent" : "border-dashed border-border text-text-3 hover:text-text-2",
            )}
          >
            <CloudUpload className="size-[22px]" />
            {dragging ? `Drop to upload to /${target}` : `Drop files here or click to upload to /${target}`}
          </button>
          {items.length === 0 ? (
            <EmptyState icon={<FileText />} title="No files here yet">Upload images or PDFs to use them across the site.</EmptyState>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
              {items.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className={cn(
                    "flex flex-col gap-2 rounded-[14px] border p-2 text-left transition-colors",
                    selected?.id === m.id ? "border-accent bg-surface-2" : "border-border bg-surface hover:border-text-3",
                  )}
                >
                  <span className="grid aspect-[16/10] place-items-center overflow-hidden rounded-[9px] bg-bg">
                    {isImage(m) ? (
                      // eslint-disable-next-line @next/next/no-img-element -- admin thumbnails, any size
                      <img src={m.url} alt={m.alt ?? ""} loading="lazy" className="size-full object-cover" />
                    ) : (
                      <FileText className="size-7 text-text-3" />
                    )}
                  </span>
                  <span className="truncate px-1 text-[12px] font-medium text-text">{m.filename}</span>
                  <span className="px-1 font-mono text-[10px] text-text-3">{formatBytes(m.size)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {selected && (
          <aside key={selected.id} className="flex h-fit flex-col gap-4 rounded-[16px] border border-border bg-surface p-[18px] xl:sticky xl:top-[84px]">
            <div className="grid aspect-[16/10] place-items-center overflow-hidden rounded-[10px] bg-bg">
              {isImage(selected) ? (
                // eslint-disable-next-line @next/next/no-img-element -- admin preview
                <img src={selected.url} alt={selected.alt ?? ""} className="size-full object-contain" />
              ) : (
                <FileText className="size-10 text-text-3" />
              )}
            </div>
            <p className="truncate text-[15px] font-semibold text-text">{selected.filename}</p>
            <dl className="flex flex-col">
              {[
                ["Size", `${formatBytes(selected.size)}${selected.width ? ` · ${selected.width}×${selected.height}` : ""}`],
                ["Folder", `/${selected.folder}`],
                ["Uploaded", selected.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })],
                ["Used in", selected.usedIn.length ? selected.usedIn.join(", ") : "Not used"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-border py-2">
                  <dt className="text-[12px] text-text-3">{k}</dt>
                  <dd className="text-right font-mono text-[11px] text-text-2">{v}</dd>
                </div>
              ))}
            </dl>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-text-2">Alt text</span>
              <input
                defaultValue={selected.alt ?? ""}
                placeholder="Describe the image"
                className={inputClass}
                onBlur={async (e) => {
                  if (e.currentTarget.value !== (selected.alt ?? "")) toastResult(await saveAltText(selected.id, e.currentTarget.value), "Alt text saved");
                }}
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <AdminButton
                size="sm"
                icon={<Copy />}
                onClick={async () => {
                  await navigator.clipboard.writeText(new URL(selected.url, location.origin).href);
                  toast("URL copied");
                }}
              >
                Copy URL
              </AdminButton>
              <AdminButton size="sm" icon={<RefreshCw />} onClick={() => replacer.current?.click()}>
                Replace
              </AdminButton>
              <AdminButton size="sm" variant="danger" icon={<Trash2 />} onClick={remove}>
                Delete
              </AdminButton>
            </div>
          </aside>
        )}
      </div>
    </>
  );
};
