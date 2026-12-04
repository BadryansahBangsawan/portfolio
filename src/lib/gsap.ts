"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
import { Flip } from "gsap/Flip";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(
  useGSAP,
  ScrollTrigger,
  SplitText,
  Flip,
  Draggable,
  InertiaPlugin,
  ScrambleTextPlugin,
);

gsap.defaults({ ease: "expo.out", duration: 0.9 });

/** Shared easing/timing so every section moves the same way. */
export const MOTION = {
  ease: "expo.out",
  easeInOut: "power3.inOut",
  stagger: 0.06,
  /** ScrollTrigger start for reveals: when the element's top hits 85% of the viewport. */
  start: "top 85%",
} as const;

export const FULL_MOTION = "(prefers-reduced-motion: no-preference)";

export {
  Draggable,
  Flip,
  gsap,
  ScrollTrigger,
  SplitText,
  useGSAP,
};
