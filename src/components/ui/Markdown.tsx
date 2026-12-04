import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/cn";

const components: Components = {
  h1: ({ children }) => <h2 className="font-display text-[26px] font-semibold tracking-[-0.6px] text-text lg:text-[32px]">{children}</h2>,
  h2: ({ children }) => <h2 className="font-display text-[22px] font-semibold tracking-[-0.4px] text-text lg:text-[24px]">{children}</h2>,
  h3: ({ children }) => <h3 className="font-display text-[19px] font-semibold text-text">{children}</h3>,
  p: ({ children }) => <p className="text-[15px] leading-[1.7] text-text-2 lg:text-[17px]">{children}</p>,
  a: ({ href, children }) => (
    <a href={href} target={href?.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="text-text underline decoration-accent underline-offset-4 hover:text-accent">
      {children}
    </a>
  ),
  ul: ({ children }) => <ul className="flex flex-col gap-2.5 pl-1">{children}</ul>,
  ol: ({ children }) => <ol className="flex list-decimal flex-col gap-2.5 pl-5 text-text-2 marker:font-mono marker:text-text-3">{children}</ol>,
  li: ({ children, className }) => (
    <li className={cn("flex gap-2.5 text-[15px] leading-[1.6] text-text-2 lg:text-[17px] [ol_&]:list-item", className)}>
      <span aria-hidden className="font-mono text-[13px] leading-[1.9] text-accent [ol_&]:hidden">→</span>
      <span>{children}</span>
    </li>
  ),
  blockquote: ({ children }) => <blockquote className="border-l-2 border-accent pl-5 font-serif text-[22px] text-text italic">{children}</blockquote>,
  hr: () => <hr className="border-border" />,
  code: ({ className, children }) =>
    className ? (
      <code className={cn("font-mono", className)}>{children}</code>
    ) : (
      <code className="rounded-[6px] bg-surface-2 px-1.5 py-0.5 font-mono text-[0.88em] text-text">{children}</code>
    ),
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-[16px] border border-border bg-surface p-6 font-mono text-[14px] leading-[1.7] text-text">{children}</pre>
  ),
  table: ({ children }) => (
    <div className="overflow-x-auto rounded-[16px] border border-border">
      <table className="w-full text-left text-[14px]">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border-b border-border bg-surface px-4 py-3 font-mono text-[12px] font-normal text-text-3 uppercase">{children}</th>,
  td: ({ children }) => <td className="border-b border-border px-4 py-3 text-text-2">{children}</td>,
  // eslint-disable-next-line @next/next/no-img-element -- markdown images may be any size; /media is cached at the edge
  img: ({ src, alt }) => <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" className="w-full rounded-[16px] border border-border" />,
};

/** Renders project write-ups (GFM, no raw HTML) in the site's type scale. */
export const Markdown = ({ children, className }: { children: string; className?: string }) => (
  <div className={cn("flex flex-col gap-6", className)}>
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {children}
    </ReactMarkdown>
  </div>
);
