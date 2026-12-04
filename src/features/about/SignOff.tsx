"use client";

import { useRef } from "react";

import { Signature } from "@/components/ui/Signature";
import { FULL_MOTION, gsap, useGSAP } from "@/lib/gsap";

/** Signature that "writes" itself with a left-to-right wipe, then the name. */
export const SignOff = ({ regards, name }: { regards: string; name: string }) => {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(FULL_MOTION, () => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top 85%", once: true } });
        tl.fromTo(
          "svg",
          { clipPath: "inset(0 100% 0 0)" },
          { clipPath: "inset(0 0% 0 0)", duration: 1.8, ease: "power2.inOut" },
        ).from("[data-name] > *", { autoAlpha: 0, x: -10, stagger: 0.12, duration: 0.7 }, "-=0.6");
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="flex items-center gap-4 pt-2 lg:gap-5">
      <div className="px-2.5 py-2.5">
        <Signature />
      </div>
      <div data-name="" className="flex flex-col gap-0.5 lg:gap-1">
        <span className="font-serif text-[20px] text-text-2 italic lg:text-[22px]">{regards}</span>
        <span className="text-[15px] font-semibold text-text lg:text-[16px]">{name}</span>
      </div>
    </div>
  );
};
