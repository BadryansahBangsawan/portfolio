import { ArrowLeft, ArrowRight, ArrowUpRight, Lock } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Reveal } from "@/components/motion/Reveal";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { Footer } from "@/components/site/Footer";
import { GithubIcon } from "@/components/ui/BrandIcons";
import { Markdown } from "@/components/ui/Markdown";
import { Link } from "@/i18n/navigation";
import { getSessionUser } from "@/server/auth/session";
import { getProjectBySlug, getPublishedProjects } from "@/server/queries/projects";

type Props = PageProps<"/[locale]/projects/[slug]">;

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) return {};
  return {
    title: project.title,
    description: project.description,
    openGraph: project.cover ? { images: [project.cover] } : undefined,
  };
};

export default async function ProjectDetailPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  const [t, project, all] = await Promise.all([
    getTranslations("ProjectDetail"),
    getProjectBySlug(slug, user?.isAdmin),
    getPublishedProjects(),
  ]);
  if (!project) notFound();

  const index = all.findIndex((p) => p.slug === slug);
  const next = all.length > 1 ? all[(index + 1) % all.length] : null;

  const button =
    "inline-flex items-center justify-center gap-2.5 rounded-full px-[22px] py-[14px] text-[15px] leading-none font-semibold whitespace-nowrap [&_svg]:size-[18px] max-lg:flex-1 max-lg:px-4";
  const facts: [string, string][] = [
    [t("category"), project.category],
    ...(project.type ? ([[t("type"), project.type]] as [string, string][]) : []),
    [t("source"), project.linkGithub ? t("open") : t("private")],
  ];

  const actions = (
    <>
            {project.linkDemo && (
              <a href={project.linkDemo} target="_blank" rel="noreferrer" className={`${button} bg-accent text-on-accent hover:brightness-110`}>
                {t("liveDemo")} <ArrowUpRight />
              </a>
            )}
            {project.linkGithub ? (
              <a href={project.linkGithub} target="_blank" rel="noreferrer" className={`${button} border border-border bg-surface text-text hover:bg-surface-2 [&_svg]:text-text-2`}>
                <GithubIcon /> {t("sourceCode")}
              </a>
            ) : (
              <span className={`${button} border border-border bg-surface text-text [&_svg]:text-text-2`}>
                <Lock /> {t("privateRepo")}
              </span>
            )}
    </>
  );

  return (
    <>
      <header className="flex flex-col gap-6 px-5 pt-5 lg:gap-8 lg:px-12 lg:pt-14 lg:pb-12">
        <div className="hidden items-center gap-2.5 lg:flex">
          <Link href="/projects" aria-label={t("back")} className="grid size-9 place-items-center rounded-full border border-border bg-surface text-text hover:bg-surface-2">
            <ArrowLeft className="size-4" />
          </Link>
          <p className="font-mono text-[13px] text-text-3">
            <Link href="/projects" className="hover:text-text">{t("projects")}</Link>  /  {project.title}
          </p>
        </div>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SplitReveal
            as="h1"
            immediate
            by="words"
            className="font-display text-[44px] leading-[1] font-bold tracking-[-1.8px] text-text lg:text-[104px] lg:leading-[0.95] lg:tracking-[-4.5px]"
          >
            {project.title}
          </SplitReveal>
          <Reveal immediate delay={0.3} className="flex gap-3 max-lg:hidden">
            {actions}
          </Reveal>
        </div>
      </header>

      {project.cover && (
        <Reveal immediate delay={0.2} className="px-5 pt-6 lg:px-12 lg:pt-0">
          <div className="relative aspect-[350/230] overflow-hidden rounded-[18px] border border-border bg-surface-2 lg:aspect-[1344/760] lg:rounded-[28px]">
            <Image src={project.cover} alt={project.title} fill priority sizes="(min-width: 1440px) 1344px, 100vw" className="object-cover object-top" />
          </div>
        </Reveal>
      )}

      <div className="flex gap-2.5 px-5 pt-6 lg:hidden">{actions}</div>

      <div className="flex flex-col gap-6 px-5 pt-6 lg:flex-row lg:gap-24 lg:px-12 lg:pt-[72px]">
        <aside className="lg:sticky lg:top-28 lg:w-[340px] lg:shrink-0 lg:self-start">
          <dl>
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-border py-3 lg:py-4">
                <dt className="font-mono text-[12px] text-text-3">{k}</dt>
                <dd className="text-right text-[15px] text-text">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="pt-6 pb-3 font-mono text-[11px] tracking-[1.2px] text-text-3 uppercase max-lg:hidden">{t("stack")}</p>
          <ul className="flex flex-wrap gap-1.5 max-lg:pt-3">
            {project.stacks.map((s) => (
              <li key={s} className="rounded-full border border-border px-3 py-1.5 font-mono text-[12px] leading-none text-text-2">
                {s}
              </li>
            ))}
          </ul>
        </aside>

        <article className="flex min-w-0 flex-1 flex-col gap-6">
          <SplitReveal
            as="p"
            className="font-display text-[22px] leading-[1.3] font-medium tracking-[-0.5px] text-text lg:text-[32px] lg:tracking-[-0.8px]"
          >
            {project.description}
          </SplitReveal>
          {project.content && <Markdown>{project.content}</Markdown>}
        </article>
      </div>

      {next && next.slug !== project.slug && (
        <div className="px-5 pt-10 lg:px-12 lg:pt-24">
          <Link
            href={`/projects/${next.slug}`}
            className="group flex items-center gap-3.5 rounded-[18px] border border-border bg-surface p-3.5 transition-colors hover:bg-surface-2 lg:gap-8 lg:rounded-[24px] lg:p-8"
          >
            <span className="relative aspect-[8/5] w-[84px] shrink-0 overflow-hidden rounded-[10px] bg-surface-2 lg:w-[240px] lg:rounded-[14px]">
              {next.cover && <Image src={next.cover} alt="" fill sizes="240px" className="object-cover object-top transition-transform duration-700 group-hover:scale-105" />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1 lg:gap-2.5">
              <span className="font-mono text-[11px] tracking-[1.2px] text-accent uppercase lg:text-[12px]">{t("nextProject")}  →</span>
              <span className="truncate font-display text-[18px] font-semibold tracking-[-0.4px] text-text lg:text-[48px] lg:tracking-[-1.6px]">
                {next.title}
              </span>
            </span>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-on-accent transition-transform duration-500 group-hover:translate-x-1 lg:size-16">
              <ArrowRight className="size-5 lg:size-[26px]" />
            </span>
          </Link>
        </div>
      )}
      <Footer />
    </>
  );
}
