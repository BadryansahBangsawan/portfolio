"use client";

import { ArrowUpRight, LayoutGrid, List, Search } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { Flip, FULL_MOTION, gsap, useGSAP } from "@/lib/gsap";
import type { ProjectCard as Project } from "@/server/queries/projects";

import { ProjectCard } from "./ProjectCard";

type View = "grid" | "list";

const Stack = ({ items }: { items: string[] }) => (
  <ul className="flex flex-wrap gap-1.5">
    {items.slice(0, 5).map((s) => (
      <li key={s} className="rounded-full border border-border px-3 py-1.5 font-mono text-[12px] leading-none text-text-2">
        {s}
      </li>
    ))}
  </ul>
);

/** Featured first row: big cover + text column (desktop grid view). */
const Featured = ({ project, total }: { project: Project; total: number }) => {
  const t = useTranslations("Projects");
  return (
    <article data-flip-id={project.slug} className="group hidden items-center gap-10 lg:flex">
      <Link
        href={`/projects/${project.slug}`}
        className="relative block aspect-[82/50] w-[61%] shrink-0 overflow-hidden rounded-[22px] border border-border bg-surface-2"
      >
        {project.cover && (
          <Image src={project.cover} alt={project.title} fill sizes="820px" priority className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]" />
        )}
        <span className="absolute right-5 bottom-5 flex translate-y-3 items-center gap-2 rounded-full bg-accent px-[18px] py-3 text-[14px] font-semibold text-on-accent opacity-0 shadow-[0_8px_24px_#00000066] transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          {t("viewProject")} <ArrowUpRight className="size-4" />
        </span>
      </Link>
      <div className="flex min-w-0 flex-col gap-[18px]">
        <p className="font-mono text-[12px] text-accent uppercase">
          01 / {String(total).padStart(2, "0")}  ·  {project.category}
        </p>
        <h2 className="font-display text-[48px] leading-none font-semibold tracking-[-1.6px] text-text">
          <Link href={`/projects/${project.slug}`}>{project.title}</Link>
        </h2>
        <p className="text-[17px] leading-[1.6] text-text-2">{project.description}</p>
        <Stack items={project.stacks} />
        <div className="flex gap-5 pt-2 font-mono text-[13px] text-text">
          {project.linkDemo && (
            <a href={project.linkDemo} target="_blank" rel="noreferrer" className="hover:text-accent">
              {t("liveDemo")}
            </a>
          )}
          <Link href={`/projects/${project.slug}`} className="hover:text-accent">
            {t("caseStudy")}
          </Link>
        </div>
      </div>
    </article>
  );
};

const Row = ({ project, index }: { project: Project; index: number }) => (
  <Link
    href={`/projects/${project.slug}`}
    data-flip-id={project.slug}
    className="group flex items-center gap-4 border-b border-border py-5 lg:gap-8"
  >
    <span className="font-mono text-[13px] text-text-3">{String(index + 1).padStart(2, "0")}</span>
    <span className="relative hidden aspect-[8/5] w-28 shrink-0 overflow-hidden rounded-[10px] border border-border bg-surface-2 sm:block">
      {project.cover && <Image src={project.cover} alt="" fill sizes="112px" className="object-cover object-top" />}
    </span>
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="font-display text-[20px] font-semibold tracking-[-0.5px] text-text transition-colors group-hover:text-accent lg:text-[26px]">
        {project.title}
      </span>
      <span className="truncate text-[14px] text-text-2">{project.description}</span>
    </span>
    <span className="hidden font-mono text-[12px] text-text-3 md:block">{project.category}</span>
    <ArrowUpRight className="size-5 shrink-0 text-text-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
  </Link>
);

export const ProjectsBrowser = ({
  projects,
  categories,
}: {
  projects: Project[];
  categories: { name: string; count: number }[];
}) => {
  const t = useTranslations("Projects");
  const tHome = useTranslations("Home");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [view, setView] = useState<View>("grid");
  const list = useRef<HTMLDivElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter(
      (p) =>
        (!category || p.category === category) &&
        (!q || `${p.title} ${p.description} ${p.category} ${p.stacks.join(" ")}`.toLowerCase().includes(q)),
    );
  }, [projects, query, category]);

  const capture = () => {
    if (list.current) flipState.current = Flip.getState(list.current.querySelectorAll("[data-flip-id]"));
  };

  useGSAP(
    () => {
      const state = flipState.current;
      flipState.current = null;
      if (!state || !matchMedia(FULL_MOTION).matches) return;
      Flip.from(state, {
        duration: 0.6,
        ease: "expo.inOut",
        absolute: true,
        nested: true,
        onEnter: (els) => gsap.fromTo(els, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6 }),
        onLeave: (els) => gsap.to(els, { opacity: 0, duration: 0.25 }),
      });
    },
    { dependencies: [visible, view], scope: list },
  );

  const [first, ...rest] = visible;

  return (
    <>
      <div className="sticky top-14 z-20 flex flex-col gap-3 border-y border-border bg-bg/85 px-5 py-3 backdrop-blur-md lg:static lg:flex-row lg:items-center lg:gap-4 lg:border-b-0 lg:bg-transparent lg:px-12 lg:py-5 lg:backdrop-blur-none">
        <label className="flex items-center gap-2.5 rounded-full border border-border bg-surface px-3.5 py-2.5 lg:w-[320px]">
          <Search className="size-4 text-text-3" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              capture();
              setQuery(e.target.value);
            }}
            placeholder={t("search")}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-text outline-none placeholder:text-text-3"
          />
        </label>
        <div className="-mx-5 flex flex-1 gap-2 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:px-0">
          {[{ name: null as string | null, label: t("all"), count: projects.length }, ...categories.map((c) => ({ name: c.name as string | null, label: c.name, count: c.count }))].map((c) => (
            <button
              key={c.label}
              type="button"
              aria-pressed={category === c.name}
              onClick={() => {
                capture();
                setCategory(c.name);
              }}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 font-mono text-[12px] leading-none whitespace-pre transition-colors",
                category === c.name ? "border-text bg-text text-bg" : "border-border text-text-2 hover:text-text",
              )}
            >
              {c.label}  {c.count}
            </button>
          ))}
        </div>
        <div role="group" className="hidden rounded-full border border-border bg-surface p-[3px] lg:flex">
          {(["grid", "list"] as const).map((v) => {
            const Icon = v === "grid" ? LayoutGrid : List;
            return (
              <button
                key={v}
                type="button"
                aria-label={t(v)}
                aria-pressed={view === v}
                onClick={() => {
                  capture();
                  setView(v);
                }}
                className={cn("grid h-8 w-9 place-items-center rounded-full", view === v ? "bg-surface-2 text-text" : "text-text-3")}
              >
                <Icon className="size-4" />
              </button>
            );
          })}
        </div>
      </div>

      <div ref={list} className="px-5 pt-6 lg:px-12 lg:pt-12">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-24 text-center">
            <p className="text-[15px] text-text-2">{t("empty", { query: query || category || "" })}</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory(null);
              }}
              className="font-mono text-[13px] text-accent"
            >
              {t("clear")}
            </button>
          </div>
        ) : view === "list" ? (
          <div className="border-t border-border">
            {visible.map((p, i) => (
              <Row key={p.slug} project={p} index={i} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-8 lg:gap-12">
            {first && <Featured project={first} total={visible.length} />}
            <div className="grid gap-8 lg:grid-cols-2 lg:gap-x-6 lg:gap-y-12">
              {/* On phones the featured project is just the first card. */}
              {first && (
                <div data-flip-id={`${first.slug}-m`} className="lg:hidden">
                  <ProjectCard project={first} index={0} highlight viewLabel={tHome("viewCase")} sizes="100vw" />
                </div>
              )}
              {rest.map((p, i) => (
                <div key={p.slug} data-flip-id={p.slug}>
                  <ProjectCard project={p} index={i + 1} viewLabel={tHome("viewCase")} sizes="(min-width: 1024px) 660px, 100vw" />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
};
