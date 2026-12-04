import { ArrowUpRight } from "lucide-react";
import Image from "next/image";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import type { ProjectCard as Project } from "@/server/queries/projects";

/** Cover with a "View case" pill on hover + numbered meta (Home carousel, Projects grid). */
export const ProjectCard = ({
  project,
  index,
  highlight = false,
  viewLabel,
  sizes,
  className,
}: {
  project: Project;
  index: number;
  highlight?: boolean;
  viewLabel: string;
  sizes: string;
  className?: string;
}) => (
  <article className={cn("group flex flex-col gap-3 lg:gap-[18px]", className)}>
    <Link
      href={`/projects/${project.slug}`}
      draggable={false}
      className="relative block aspect-[8/5] overflow-hidden rounded-[18px] border border-border bg-surface-2"
    >
      {project.cover && (
        <Image
          src={project.cover}
          alt={project.title}
          fill
          sizes={sizes}
          draggable={false}
          className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      )}
      <span className="absolute right-4 bottom-4 flex translate-y-3 items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-[14px] font-semibold text-on-accent opacity-0 shadow-[0_8px_24px_#00000066] transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
        {viewLabel}
        <ArrowUpRight className="size-4" />
      </span>
    </Link>
    <div className="flex gap-4">
      <span className={cn("font-mono text-[13px] leading-[29px]", highlight ? "text-accent" : "text-text-3")}>
        {String(index + 1).padStart(2, "0")}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="truncate font-display text-[20px] font-semibold tracking-[-0.5px] text-text lg:text-[24px]">
            <Link href={`/projects/${project.slug}`} draggable={false}>
              {project.title}
            </Link>
          </h3>
          <span className="shrink-0 font-mono text-[12px] text-text-3">{project.category}</span>
        </div>
        <p className="line-clamp-2 text-[14px] leading-[1.5] text-text-2 lg:text-[15px]">{project.description}</p>
        <ul className="flex flex-wrap gap-1.5 pt-1">
          {project.stacks.slice(0, 4).map((s) => (
            <li key={s} className="rounded-full border border-border px-3 py-1.5 font-mono text-[12px] leading-none text-text-2">
              {s}
            </li>
          ))}
        </ul>
      </div>
    </div>
  </article>
);
