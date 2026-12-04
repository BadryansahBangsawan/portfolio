"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { SplitReveal } from "@/components/motion/SplitReveal";
import { cn } from "@/lib/cn";
import { Draggable, Flip, FULL_MOTION, gsap, useGSAP } from "@/lib/gsap";
import type { ProjectCard as Project } from "@/server/queries/projects";

import { ProjectCard } from "../projects/ProjectCard";

const DESKTOP = "(min-width: 1024px)";

/** Home "Selected Work": filterable, draggable carousel of project cards. */
export const SelectedWork = ({
  projects,
  categories,
}: {
  projects: Project[];
  categories: { name: string; count: number }[];
}) => {
  const t = useTranslations("Home");
  const [filter, setFilter] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const root = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const draggable = useRef<Draggable | null>(null);
  const flipState = useRef<Flip.FlipState | null>(null);

  const visible = projects.filter((p) => !filter || p.category === filter);

  // Desktop: drag with inertia, arrows step one card, progress follows x.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(DESKTOP, () => {
        const el = track.current!;
        const bounds = () => ({
          minX: Math.min(0, viewport.current!.clientWidth - el.scrollWidth - 48),
          maxX: 0,
        });
        const sync = () => {
          const { minX } = bounds();
          const ratio = minX ? gsap.getProperty(el, "x") as number / minX : 1;
          gsap.set(progress.current, { scaleX: 0.15 + 0.85 * gsap.utils.clamp(0, 1, ratio) });
        };
        const [d] = Draggable.create(el, {
          type: "x",
          bounds: bounds(),
          inertia: true,
          edgeResistance: 0.85,
          dragClickables: true,
          cursor: "grab",
          activeCursor: "grabbing",
          minimumMovement: 6,
          onDrag: sync,
          onThrowUpdate: sync,
          snap: (x) => {
            const step = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 580;
            return gsap.utils.clamp(bounds().minX, 0, Math.round(x / (step + 20)) * (step + 20));
          },
        });
        draggable.current = d;
        sync();
        const onResize = () => d.applyBounds(bounds());
        window.addEventListener("resize", onResize);
        return () => {
          window.removeEventListener("resize", onResize);
          d.kill();
          draggable.current = null;
          gsap.set(el, { x: 0 });
        };
      });
    },
    { scope: root },
  );

  // Re-layout cards with Flip whenever the filter changes.
  useGSAP(
    () => {
      const state = flipState.current;
      if (!state) return;
      flipState.current = null;
      gsap.set(track.current, { x: 0 });
      draggable.current?.update();
      draggable.current?.applyBounds({
        minX: Math.min(0, viewport.current!.clientWidth - track.current!.scrollWidth - 48),
        maxX: 0,
      });
      gsap.set(progress.current, { scaleX: 0.15 });
      if (!matchMedia(FULL_MOTION).matches) return;
      Flip.from(state, {
        duration: 0.7,
        ease: "expo.inOut",
        absolute: true,
        onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.6, delay: 0.15 }),
        onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.92, duration: 0.3 }),
      });
    },
    { dependencies: [filter], scope: root },
  );

  const choose = (next: string | null) => {
    if (next === filter) return;
    flipState.current = Flip.getState(track.current!.children);
    setFilter(next);
    setPage(0);
    viewport.current?.scrollTo({ left: 0 });
  };

  const step = (dir: 1 | -1) => {
    const el = track.current!;
    const d = draggable.current;
    if (!d) return;
    const card = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 560;
    const target = gsap.utils.clamp(d.minX, 0, (gsap.getProperty(el, "x") as number) - dir * (card + 20));
    gsap.to(el, {
      x: target,
      duration: 0.8,
      ease: "expo.out",
      onUpdate: () => {
        d.update();
        const ratio = d.minX ? (gsap.getProperty(el, "x") as number) / d.minX : 1;
        gsap.set(progress.current, { scaleX: 0.15 + 0.85 * ratio });
      },
    });
  };

  const chip = (label: string, count: number, value: string | null) => (
    <button
      key={label}
      type="button"
      aria-pressed={filter === value}
      onClick={() => choose(value)}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1.5 font-mono text-[12px] leading-none whitespace-pre transition-colors",
        filter === value ? "border-text bg-text text-bg" : "border-border text-text-2 hover:text-text",
      )}
    >
      {label}  {count}
    </button>
  );

  return (
    <section ref={root} className="pt-14 lg:py-[72px]">
      <div className="flex flex-col gap-5 px-5 lg:flex-row lg:items-end lg:justify-between lg:px-12">
        <SplitReveal
          as="h2"
          className="font-display text-[32px] leading-[1.05] font-semibold tracking-[-1px] text-text lg:text-[48px] lg:tracking-[-1.5px]"
        >
          {t("workTitle")}
        </SplitReveal>
        <div className="flex items-center gap-6">
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:px-0">
            {chip(t("all"), projects.length, null)}
            {categories.map((c) => chip(c.name, c.count, c.name))}
          </div>
          <div className="hidden gap-2 lg:flex">
            <button
              type="button"
              aria-label={t("previous")}
              onClick={() => step(-1)}
              className="grid size-11 place-items-center rounded-full border border-border bg-surface text-text-2 transition-colors hover:text-text"
            >
              <ArrowLeft className="size-[18px]" />
            </button>
            <button
              type="button"
              aria-label={t("next")}
              onClick={() => step(1)}
              className="grid size-11 place-items-center rounded-full border border-border bg-text text-bg transition-opacity hover:opacity-90"
            >
              <ArrowRight className="size-[18px]" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={viewport}
        onScroll={(e) => {
          const el = e.currentTarget;
          const card = (el.querySelector("article") as HTMLElement | null)?.offsetWidth ?? 300;
          setPage(Math.round(el.scrollLeft / (card + 12)));
        }}
        className="mt-6 snap-x snap-mandatory overflow-x-auto px-5 [scrollbar-width:none] lg:mt-8 lg:snap-none lg:overflow-hidden lg:pr-0 lg:pl-12"
      >
        <div ref={track} className="flex w-max gap-3 lg:gap-5">
          {projects.map((project, i) => {
            const shown = !filter || project.category === filter;
            return (
              <div
                key={project.slug}
                data-flip-id={project.slug}
                className={cn("w-[300px] shrink-0 snap-start lg:w-[560px]", !shown && "hidden")}
              >
                <ProjectCard
                  project={project}
                  index={i}
                  highlight={i === 0}
                  viewLabel={t("viewCase")}
                  sizes="(min-width: 1024px) 560px, 300px"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Desktop: ember progress line. Phone: pager dots. */}
      <div className="mt-8 hidden items-center gap-4 pr-12 pl-12 lg:flex">
        <span className="relative h-0.5 flex-1 bg-border">
          <span ref={progress} className="absolute inset-0 origin-left scale-x-[0.15] bg-accent" />
        </span>
        <span className="font-mono text-[12px] text-text-3">{t("dragHint")}</span>
      </div>
      <div className="mt-5 flex gap-1.5 px-5 lg:hidden" aria-hidden>
        {visible.map((p, i) => (
          <span
            key={p.slug}
            className={cn("h-1.5 rounded-full transition-all", i === page ? "w-5 bg-accent" : "w-1.5 bg-border")}
          />
        ))}
      </div>
    </section>
  );
};
