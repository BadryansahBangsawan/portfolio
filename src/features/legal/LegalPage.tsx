import { SplitReveal } from "@/components/motion/SplitReveal";
import { Footer } from "@/components/site/Footer";

import { EFFECTIVE, LEGAL } from "./content";

/** Restyled Privacy / Terms page: big title, numbered sections. */
export const LegalPage = ({ doc, locale }: { doc: keyof typeof LEGAL; locale: string }) => {
  const content = LEGAL[doc][locale === "id" ? "id" : "en"];
  const date = new Date(`${EFFECTIVE}T00:00:00Z`).toLocaleDateString(locale === "id" ? "id-ID" : "en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <>
      <header className="px-5 pt-8 pb-8 lg:px-12 lg:pt-[88px] lg:pb-14">
        <p className="font-mono text-[12px] text-text-3 uppercase">
          {content.effective} · {date}
        </p>
        <SplitReveal
          as="h1"
          immediate
          className="mt-4 font-display text-[48px] leading-[0.98] font-bold tracking-[-2px] text-text lg:text-[96px] lg:tracking-[-4px]"
        >
          {content.title}
        </SplitReveal>
        <p className="mt-6 max-w-[680px] text-[16px] leading-[1.7] text-text-2 lg:text-[18px]">{content.intro}</p>
      </header>
      <div className="border-t border-border px-5 lg:px-12">
        <ol className="mx-auto flex max-w-[860px] flex-col">
          {content.sections.map((s, i) => (
            <li key={s.heading} className="grid gap-3 border-b border-border py-8 lg:grid-cols-[120px_1fr] lg:gap-8 lg:py-10">
              <span className="font-mono text-[13px] text-accent">{String(i + 1).padStart(2, "0")}</span>
              <div className="flex flex-col gap-3">
                <h2 className="font-display text-[22px] font-semibold tracking-[-0.4px] text-text lg:text-[26px]">{s.heading}</h2>
                {s.body.map((p) => (
                  <p key={p} className="text-[15px] leading-[1.7] text-text-2 lg:text-[16px]">
                    {p}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <Footer />
    </>
  );
};
