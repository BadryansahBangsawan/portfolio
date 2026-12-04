import { ArrowUpRight, GraduationCap } from "lucide-react";
import Image from "next/image";

import type { Education } from "@/server/queries/about";

export const EducationList = ({
  items,
  present,
  visitLabel,
}: {
  items: Education[];
  present: string;
  visitLabel: string;
}) => (
  <div className="flex flex-col gap-3.5 lg:gap-7">
    {items.map((e) => {
      const linkButton = (edu: Education) => (
        <a
          href={edu.link!}
          target="_blank"
          rel="noreferrer"
          aria-label={`${visitLabel}: ${edu.school}`}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-text transition-colors hover:bg-accent hover:text-on-accent lg:size-10"
        >
          <ArrowUpRight className="size-[18px]" />
        </a>
      );
      const years = `${e.startYear} — ${e.endYear && e.endYear <= new Date().getFullYear() ? e.endYear : present}`;
      return (
        <article key={e.id} className="flex flex-col gap-3.5 rounded-[20px] border border-border p-[18px] lg:flex-row lg:items-center lg:gap-5 lg:p-7">
          <div className="flex flex-1 items-center gap-3 lg:gap-5">
            <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-[12px] border border-border bg-surface-2 lg:size-14 lg:rounded-[14px]">
              {e.logo ? (
                <Image src={e.logo} alt={e.school} fill sizes="56px" className="bg-white object-contain p-1" />
              ) : (
                <GraduationCap className="size-6 text-accent" />
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <h3 className="font-display text-[18px] font-semibold tracking-[-0.4px] text-text lg:text-[24px] lg:tracking-[-0.5px]">
                {e.school}
              </h3>
              <p className="text-[13px] text-text-2 lg:text-[15px]">
                {e.major}  ·  {e.degree}
                <span className="max-lg:hidden">  ·  {e.location}</span>
              </p>
            </div>
            {e.link && <div className="lg:hidden">{linkButton(e)}</div>}
          </div>
          <p className="font-mono text-[11px] text-text-3 lg:shrink-0 lg:text-[13px] lg:text-text">
            {years}
            <span className="lg:hidden">  ·  {e.degree}</span>
          </p>
          {e.link && <div className="max-lg:hidden">{linkButton(e)}</div>}
        </article>
      );
    })}
  </div>
);
