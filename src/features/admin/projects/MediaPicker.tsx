"use client";

import { ImageIcon, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";

import { pickableMedia } from "@/app/admin/(panel)/projects/actions";
import { cn } from "@/lib/cn";

export type PickedMedia = { key: string; url: string; filename: string; alt: string | null };

/** Modal grid of images from the media library; resolves with the chosen one. */
export const MediaPicker = ({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (m: PickedMedia) => void }) => {
  const [items, setItems] = useState<PickedMedia[] | null>(null);

  useEffect(() => {
    if (!open || items) return;
    let cancelled = false;
    pickableMedia().then((res) => !cancelled && setItems(res.ok ? (res.data ?? []) : []));
    return () => {
      cancelled = true;
    };
  }, [open, items]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[4px]" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="flex max-h-[80vh] w-full max-w-[760px] flex-col overflow-hidden rounded-[16px] border border-border bg-surface">
        <header className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-text">Pick from Media Library</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="text-text-3 hover:text-text">
            <X className="size-5" />
          </button>
        </header>
        <div className="grid grid-cols-2 gap-3 overflow-y-auto p-5 sm:grid-cols-4">
          {!items && (
            <p className="col-span-full flex items-center justify-center gap-2 py-10 text-[13px] text-text-3">
              <Loader2 className="size-4 animate-spin" /> Loading…
            </p>
          )}
          {items?.length === 0 && (
            <p className="col-span-full flex flex-col items-center gap-2 py-10 text-[13px] text-text-3">
              <ImageIcon className="size-6" /> No images yet — upload some first.
            </p>
          )}
          {items?.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                onPick(m);
                onClose();
              }}
              className={cn("flex flex-col gap-1.5 rounded-[12px] border border-border p-1.5 text-left hover:border-accent")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
              <img src={m.url} alt={m.alt ?? ""} className="aspect-[16/10] w-full rounded-[8px] object-cover" />
              <span className="truncate px-1 text-[11px] text-text-2">{m.filename}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
