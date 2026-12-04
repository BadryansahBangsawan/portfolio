"use client";

import { Music } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";

import { SplitReveal } from "@/components/motion/SplitReveal";
import { ListenAlongButton } from "@/components/site/ListenAlong";
import { formatMs, useNowPlaying } from "@/components/site/useNowPlaying";
import { FULL_MOTION, gsap, useGSAP } from "@/lib/gsap";

const BARS = Array.from({ length: 18 }, (_, i) => 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7)));

/** Dashboard "Spotify Now Playing" hero card. */
export const SpotifyPanel = () => {
  const t = useTranslations("Dashboard");
  const { playing } = useNowPlaying();
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!playing) return;
      gsap.matchMedia().add(FULL_MOTION, () => {
        gsap.utils.toArray<HTMLElement>("[data-bar]").forEach((bar) =>
          gsap.to(bar, {
            scaleY: () => gsap.utils.random(0.2, 1),
            duration: () => gsap.utils.random(0.25, 0.55),
            ease: "sine.inOut",
            repeat: -1,
            repeatRefresh: true,
          }),
        );
        gsap.to("[data-art]", { rotate: 360, duration: 24, ease: "none", repeat: -1 });
      });
    },
    { scope: root, dependencies: [!!playing], revertOnUpdate: true },
  );

  const progress = playing?.durationMs ? playing.progressMs / playing.durationMs : 0;

  return (
    <section
      ref={root}
      className="relative isolate flex flex-col gap-5 overflow-hidden rounded-[22px] border border-border bg-surface p-5 lg:flex-row lg:items-center lg:gap-10 lg:rounded-[28px] lg:p-8"
    >
      <span aria-hidden className="pointer-events-none absolute -top-[120px] -left-[120px] -z-10 size-[420px] rounded-full bg-[#1DB954] opacity-[0.12] blur-[100px]" />
      <div className="relative size-[120px] shrink-0 lg:size-[200px]">
        {playing?.albumArt ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote Spotify CDN art
          <img src={playing.albumArt} alt={playing.album} className="size-full rounded-[18px] object-cover shadow-[0_20px_48px_#00000080]" />
        ) : (
          <span data-art="" aria-hidden className="album-fallback block size-full rounded-[18px] opacity-50" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4 lg:gap-5">
        <p className="flex items-center gap-2 font-mono text-[11px] tracking-[1.2px] text-[#1DB954] uppercase lg:text-[12px]">
          <Music className="size-4" /> {t("nowPlaying")}
        </p>
        <div className="flex flex-col gap-2">
          {playing ? (
            <a href={playing.url ?? undefined} target="_blank" rel="noreferrer">
              <SplitReveal key={playing.title} as="p" by="words" immediate className="font-display text-[28px] leading-[1.05] font-semibold tracking-[-1px] text-text hover:text-accent lg:text-[48px] lg:tracking-[-1.6px]">
                {playing.title}
              </SplitReveal>
            </a>
          ) : (
            <p className="font-display text-[28px] font-semibold tracking-[-1px] text-text lg:text-[48px] lg:tracking-[-1.6px]">
              {t("notPlaying")}
            </p>
          )}
          <p className="text-[15px] text-text-2 lg:text-[17px]">{playing ? playing.artist : t("notPlayingSub")}</p>
        </div>
        <div className="flex items-center gap-3.5 font-mono text-[12px] text-text-3">
          <span>{playing ? formatMs(playing.progressMs) : "0:00"}</span>
          <span className="h-1 flex-1 overflow-hidden rounded-[2px] bg-surface-2">
            <span className="block h-full bg-text transition-[width] duration-1000 ease-linear" style={{ width: `${progress * 100}%` }} />
          </span>
          <span>{playing ? formatMs(playing.durationMs) : "0:00"}</span>
        </div>
        {playing && <ListenAlongButton className="w-fit" />}
      </div>
      <div aria-hidden className="hidden h-[120px] w-[220px] shrink-0 items-end gap-[5px] lg:flex">
        {BARS.map((h, i) => (
          <span key={i} data-bar="" className="flex-1 origin-bottom rounded-[3px] bg-accent" style={{ height: `${h * 100}%`, opacity: playing ? 0.45 + h * 0.45 : 0.15 }} />
        ))}
      </div>
    </section>
  );
};
