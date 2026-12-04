"use client";

import { useRef } from "react";

import { FULL_MOTION, gsap, MOTION, ScrollTrigger, useGSAP } from "@/lib/gsap";

/** Counts from 0 to `value` when scrolled into view (instant under reduced motion). */
export const CountUp = ({
  value,
  locale = "en-US",
  decimals = 0,
  className,
}: {
  value: number;
  locale?: string;
  decimals?: number;
  className?: string;
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const format = (n: number) =>
    n.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  useGSAP(
    () => {
      gsap.matchMedia().add(FULL_MOTION, () => {
        const el = ref.current;
        if (!el) return;
        const state = { n: 0 };
        el.textContent = format(0);
        const tween = gsap.to(state, {
          n: value,
          duration: 1.6,
          ease: "power3.out",
          paused: true,
          onUpdate: () => {
            el.textContent = format(state.n);
          },
        });
        ScrollTrigger.create({ trigger: el, start: MOTION.start, once: true, onEnter: () => tween.play() });
      });
    },
    { dependencies: [value] },
  );

  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  );
};
