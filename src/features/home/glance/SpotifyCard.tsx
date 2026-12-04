"use client";

import { Music } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";

import { ListenAlongButton } from "@/components/site/ListenAlong";
import { formatMs, useNowPlaying } from "@/components/site/useNowPlaying";
import { FULL_MOTION, gsap, useGSAP } from "@/lib/gsap";

import { GlanceCard } from "./GlanceCard";

// Resting bar heights (fraction of the strip) traced from the design.
const BARS = [0.3, 0.57, 0.43, 0.8, 0.5, 0.93, 0.37, 0.67, 1, 0.47, 0.73, 0.33, 0.6, 0.87, 0.4, 0.63, 0.97, 0.5, 0.77, 0.43, 0.57, 0.83, 0.37, 0.7];

export const SpotifyCard = () => {
  const t = useTranslations("Home");
  const { playing } = useNowPlaying();
  const bars = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!playing) return;
      gsap.matchMedia().add(FULL_MOTION, () => {
        gsap.utils.toArray<HTMLElement>("[data-bar]").forEach((bar) => {
          gsap.to(bar, {
            scaleY: () => gsap.utils.random(0.25, 1),
            duration: () => gsap.utils.random(0.25, 0.6),
            ease: "sine.inOut",
            repeat: -1,
            repeatRefresh: true,
          });
        });
      });
    },
    { scope: bars, dependencies: [!!playing], revertOnUpdate: true },
  );

  const progress = playing?.durationMs ? playing.progressMs / playing.durationMs : 0;

  return (
    <GlanceCard icon={<Music />} caption={t("nowPlaying")} className="lg:h-full">
      <div className="flex items-center gap-3.5 lg:gap-4">
        {playing?.albumArt ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote Spotify CDN art
          <img src={playing.albumArt} alt="" className="size-14 shrink-0 rounded-[12px] object-cover lg:size-[88px]" />
        ) : (
          <span aria-hidden className="album-fallback size-14 shrink-0 rounded-[12px] opacity-60 lg:size-[88px]" />
        )}
        <div className="min-w-0 flex-1">
          {playing ? (
            <a href={playing.url ?? undefined} target="_blank" rel="noreferrer" className="hover:underline">
              <p className="line-clamp-2 text-[15px] font-semibold text-text lg:text-[17px]">{playing.title}</p>
            </a>
          ) : (
            <p className="text-[15px] font-semibold text-text lg:text-[17px]">{t("notPlaying")}</p>
          )}
          <p className="mt-1.5 truncate text-[13px] text-text-2 lg:text-[14px]">
            {playing ? playing.artist : t("notPlayingHint")}
          </p>
        </div>
        {playing && <ListenAlongButton className="h-9 shrink-0 px-3 text-[12px]" />}
      </div>

      <div ref={bars} aria-hidden className="hidden flex-1 items-end gap-1 lg:flex">
        {BARS.map((h, i) => (
          <span
            key={i}
            data-bar=""
            className="flex-1 origin-bottom rounded-[2px] bg-accent"
            style={{ height: `${h * 100}%`, opacity: playing ? 0.45 + h * 0.4 : 0.15 }}
          />
        ))}
      </div>

      <div className="flex items-center gap-2.5 font-mono text-[11px] text-text-3">
        <span className="max-lg:hidden">{playing ? formatMs(playing.progressMs) : "0:00"}</span>
        <span className="h-[3px] flex-1 overflow-hidden rounded-[2px] bg-surface-2 lg:h-1">
          <span
            className="block h-full rounded-[2px] bg-text transition-[width] duration-1000 ease-linear"
            style={{ width: `${progress * 100}%` }}
          />
        </span>
        <span className="max-lg:hidden">{playing ? formatMs(playing.durationMs) : "0:00"}</span>
      </div>
    </GlanceCard>
  );
};
