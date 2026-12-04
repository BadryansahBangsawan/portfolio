"use client";

import { type ComponentProps, type ElementType, useRef } from "react";

import { FULL_MOTION, gsap, MOTION, ScrollTrigger, SplitText, useGSAP } from "@/lib/gsap";

type SplitRevealProps<T extends ElementType> = {
  as?: T;
  /** Split into masked lines (headings) or words. */
  by?: "lines" | "words" | "chars";
  delay?: number;
  immediate?: boolean;
} & Omit<ComponentProps<T>, "as">;

/** Masked line/word/char reveal for display type, built on SplitText. */
export const SplitReveal = <T extends ElementType = "h2">({
  as,
  by = "lines",
  delay = 0,
  immediate = false,
  children,
  ...props
}: SplitRevealProps<T>) => {
  const Tag = (as ?? "h2") as ElementType;
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;

      gsap.matchMedia().add(FULL_MOTION, () => {
        gsap.set(el, { autoAlpha: 1 });
        const split = SplitText.create(el, {
          type: by === "chars" ? "words,chars" : by,
          mask: by === "lines" ? "lines" : undefined,
          autoSplit: by === "lines",
          onSplit: (self) => {
            const parts =
              by === "lines" ? self.lines : by === "words" ? self.words : self.chars;
            const tween = gsap.from(parts, {
              yPercent: by === "lines" ? 110 : 60,
              autoAlpha: by === "lines" ? 1 : 0,
              stagger: by === "chars" ? 0.02 : MOTION.stagger * 1.5,
              duration: 1.1,
              delay,
              paused: !immediate,
            });
            if (!immediate) {
              ScrollTrigger.create({
                trigger: el,
                start: MOTION.start,
                once: true,
                onEnter: () => tween.play(),
              });
            }
            return tween;
          },
        });
        return () => split.revert();
      });
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} data-reveal="" {...props}>
      {children}
    </Tag>
  );
};
