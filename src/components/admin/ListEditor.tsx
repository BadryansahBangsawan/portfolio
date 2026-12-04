"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";

import { cn } from "@/lib/cn";

import { inputClass } from "./ui";

/** Editable ordered list of short texts (bullets, paragraphs). */
export const ListEditor = ({
  items,
  onChange,
  placeholder,
  multiline = false,
  addLabel = "Add item",
}: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
  multiline?: boolean;
  addLabel?: string;
}) => {
  const move = (i: number, d: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const Input = multiline ? "textarea" : "input";

  return (
    <div className="flex flex-col gap-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-2">
          <span className="pt-2.5 font-mono text-[12px] text-accent">→</span>
          <Input
            value={item}
            rows={multiline ? 4 : undefined}
            placeholder={placeholder}
            onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
            className={cn(inputClass, multiline && "min-h-[96px] resize-y")}
          />
          <div className="flex shrink-0 flex-col gap-0.5 pt-1">
            <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="text-text-3 hover:text-text disabled:opacity-30">
              <ArrowUp className="size-3.5" />
            </button>
            <button type="button" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)} className="text-text-3 hover:text-text disabled:opacity-30">
              <ArrowDown className="size-3.5" />
            </button>
          </div>
          <button type="button" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))} className="pt-2.5 text-text-3 hover:text-[#EF4444]">
            <X className="size-4" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, ""])} className="flex w-fit items-center gap-1.5 font-mono text-[12px] text-text-2 hover:text-accent">
        <Plus className="size-3.5" /> {addLabel}
      </button>
    </div>
  );
};
