import { Download, FileText } from "lucide-react";

import { cn } from "@/lib/cn";

const base =
  "inline-flex items-center justify-center gap-2.5 rounded-full px-[22px] py-[14px] text-[15px] leading-none font-semibold whitespace-nowrap transition-[filter,background-color] [&_svg]:size-[18px]";

/** "Download Resume" (ember) + "Portfolio PDF" (ghost); hidden when a link is unset. */
export const DownloadButtons = ({
  resumeUrl,
  portfolioUrl,
  resumeLabel,
  portfolioLabel,
  className,
  stretch = false,
}: {
  resumeUrl: string | null;
  portfolioUrl: string | null;
  resumeLabel: string;
  portfolioLabel: string;
  className?: string;
  stretch?: boolean;
}) => (
  <div className={cn("flex gap-2.5 lg:gap-3", className)}>
    {resumeUrl && (
      <a href={resumeUrl} target="_blank" rel="noreferrer" className={cn(base, "bg-accent text-on-accent hover:brightness-110", stretch && "flex-1", "max-lg:px-4")}>
        {resumeLabel}
        <Download />
      </a>
    )}
    {portfolioUrl && (
      <a href={portfolioUrl} target="_blank" rel="noreferrer" className={cn(base, "border border-border bg-surface text-text hover:bg-surface-2 [&_svg]:text-accent", stretch && "flex-1", "max-lg:px-4")}>
        <FileText />
        {portfolioLabel}
      </a>
    )}
  </div>
);
