"use client";

import { type ComponentProps, type ElementType, useRef } from "react";

import { FULL_MOTION, gsap, MOTION, ScrollTrigger, useGSAP } from "@/lib/gsap";

type RevealProps<T extends ElementType> = {
  as?: T;
  /** Animate direct children one after another instead of the element itself. */
  stagger?: boolean;
  delay?: number;
  y?: number;
  /** Reveal immediately on mount (above-the-fold) instead of on scroll. */
  immediate?: boolean;
} & Omit<ComponentProps<T>, "as">;

/** Fades + lifts content in as it scrolls into view. */
export const Reveal = <T extends ElementType = "div">({
  as,
  stagger = false,
  delay = 0,
  y = 28,
  immediate = false,
  children,
  ...props
}: RevealProps<T>) => {
  const Tag = (as ?? "div") as ElementType;
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const targets = stagger ? Array.from(el.children) : [el];

      gsap.matchMedia().add(FULL_MOTION, () => {
        gsap.set(el, { autoAlpha: 1 });
        const tween = gsap.fromTo(
          targets,
          { autoAlpha: 0, y },
          {
            autoAlpha: 1,
            y: 0,
            delay,
            stagger: stagger ? MOTION.stagger : 0,
            paused: !immediate,
          },
        );
        if (!immediate) {
          ScrollTrigger.create({
            trigger: el,
            start: MOTION.start,
            once: true,
            onEnter: () => tween.play(),
          });
        }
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
