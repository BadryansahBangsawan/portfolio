"use client";

import { ArrowUpRight, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";

import { ButtonLink } from "@/components/ui/Button";
import { FULL_MOTION, gsap, SplitText, useGSAP } from "@/lib/gsap";

export type HeroProps = {
  firstName: string;
  lastName: string;
  roles: string[];
  bio: string;
  location: string;
  workMode: string;
  focus: string;
};

/** Home "Hero": giant name, rotating role, bio + meta + CTAs. */
export const Hero = ({ firstName, lastName, roles, bio, location, workMode, focus }: HeroProps) => {
  const t = useTranslations("Home");
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL_MOTION, () => {
        gsap.set("[data-reveal]", { autoAlpha: 1 });
        const first = SplitText.create("[data-hero-first]", { type: "chars", mask: "chars" });
        const last = SplitText.create("[data-hero-last]", { type: "chars", mask: "chars" });

        const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
        tl.from(first.chars, { yPercent: 110, duration: 1.2, stagger: 0.035 })
          .from(last.chars, { yPercent: 110, rotate: 6, duration: 1.2, stagger: 0.03 }, "-=1")
          .from("[data-hero-role]", { autoAlpha: 0, x: -16, duration: 0.8 }, "-=0.7")
          .from("[data-hero-rule]", { scaleX: 0, transformOrigin: "0% 50%", duration: 1.2 }, "-=0.8")
          .from("[data-hero-item]", { autoAlpha: 0, y: 20, stagger: 0.07, duration: 0.9 }, "-=1");

        // Leaving the hero: the name drifts up and fades a little, scrubbed.
        gsap.to("[data-hero-name]", {
          yPercent: -18,
          opacity: 0.35,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });

        return () => {
          first.revert();
          last.revert();
        };
      });

      // Rotating role ticker: runs regardless of motion preference but swaps
      // instantly when reduced motion is requested.
      const items = gsap.utils.toArray<HTMLElement>("[data-role]");
      if (items.length < 2) return;
      const reduce = !matchMedia(FULL_MOTION).matches;
      let index = 0;
      const show = (i: number) =>
        items.forEach((el, j) => {
          const offset = (j - i + items.length) % items.length;
          gsap.to(el, {
            yPercent: offset === 0 ? 0 : offset === 1 ? 100 : -100,
            opacity: offset === 0 ? 1 : offset === 1 ? 0.5 : 0,
            color: offset === 0 ? "var(--accent)" : "var(--text-3)",
            duration: reduce ? 0 : 0.7,
            ease: "expo.inOut",
          });
        });
      show(0);
      const id = setInterval(() => show((index = (index + 1) % items.length)), 2600);
      return () => clearInterval(id);
    },
    { scope: root },
  );

  const meta = [
    [t("basedIn"), location],
    [t("workMode"), workMode],
    [t("focus"), focus],
  ] as const;

  return (
    <section ref={root} className="px-5 pt-9 lg:px-12 lg:pt-24 lg:pb-[72px]">
      <h1 data-hero-name="" className="font-display font-bold text-text">
        <span
          data-hero-first=""
          data-reveal=""
          className="block text-[17.7vw] leading-[0.95] tracking-[-0.05em] lg:text-[12.78vw] lg:leading-[0.92] 2xl:text-[184px]"
        >
          {firstName}
        </span>
        <span className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-7">
          <span
            data-hero-last=""
            data-reveal=""
            className="block font-serif text-[17.7vw] leading-[0.95] font-normal tracking-[-0.022em] italic lg:text-[12.78vw] lg:leading-[0.92] 2xl:text-[184px]"
          >
            {lastName}
          </span>
          <span
            data-hero-role=""
            data-reveal=""
            aria-label={roles.join(", ")}
            className="flex items-center gap-2 font-mono text-[14px] font-normal tracking-normal lg:pl-2 lg:text-[16px]"
          >
            <span aria-hidden className="text-accent lg:hidden">
              →
            </span>
            <span aria-hidden className="relative block h-[1.3em] overflow-hidden lg:h-[48px]">
              {roles.map((role, i) => (
                <span
                  key={role}
                  data-role=""
                  className="block whitespace-nowrap max-lg:absolute max-lg:inset-x-0 lg:absolute lg:top-0 lg:leading-[21px]"
                  style={{ transform: `translateY(${i === 0 ? 0 : i === 1 ? 100 : -100}%)`, color: i === 0 ? "var(--accent)" : "var(--text-3)", opacity: i === 0 ? 1 : i === 1 ? 0.5 : 0 }}
                >
                  {role}
                </span>
              ))}
              <span className="invisible block whitespace-nowrap">{roles.reduce((a, b) => (b.length > a.length ? b : a), "")}</span>
            </span>
          </span>
        </span>
      </h1>

      <div className="relative mt-6 lg:mt-10 lg:flex lg:items-end lg:gap-12 lg:pt-8">
        <span data-hero-rule="" aria-hidden className="absolute inset-x-0 top-0 h-px bg-border max-lg:hidden" />
        <p data-hero-item="" data-reveal="" className="max-w-[520px] text-[16px] leading-[1.6] text-text-2 lg:shrink-0 lg:text-[17px]">
          {bio}
        </p>
        <dl data-hero-item="" data-reveal="" className="mt-6 flex flex-col lg:mt-0 lg:flex-1 lg:gap-3">
          {meta.map(([key, value]) => (
            <div key={key} className="flex gap-4 border-b border-border py-3 lg:border-0 lg:py-0">
              <dt className="w-24 shrink-0 font-mono text-[12px] leading-[18px] text-text-3">{key}</dt>
              <dd className="text-[15px] leading-[18px] text-text">{value}</dd>
            </div>
          ))}
        </dl>
        <div data-hero-item="" data-reveal="" className="mt-6 grid grid-cols-2 gap-2.5 lg:mt-0 lg:flex lg:gap-3">
          <ButtonLink href="/projects" icon={<ArrowUpRight />} className="whitespace-nowrap max-lg:px-4">
            {t("viewProjects")}
          </ButtonLink>
          <ButtonLink href="/smart-talk" variant="ghost" icon={<Sparkles />} className="whitespace-nowrap max-lg:px-4">
            {t("askMyAi")}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
};
