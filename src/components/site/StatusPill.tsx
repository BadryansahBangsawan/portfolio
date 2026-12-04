"use client";

import { ArrowUpRight, ChevronLeft, ChevronRight, ChevronUp, ExternalLink, GitBranch, GitCommitHorizontal, Lock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { Equalizer } from "./Equalizer";
import { ListenAlongButton } from "./ListenAlong";
import { LiveClock } from "./LiveClock";
import { type Coding, longAgo, shortAgo, useMinuteClock, useNowCoding } from "./useNowCoding";
import { formatMs, useNowPlaying } from "./useNowPlaying";

export type StatusInfo = {
  text: string;
  city: string;
  timezone: string;
  timezoneLabel: string;
  openToWork: boolean;
};

type Playing = NonNullable<ReturnType<typeof useNowPlaying>["playing"]>;

const CODING = "#fb923c";

const AlbumArt = ({ src, className }: { src: string | null; className: string }) =>
  src ? (
    // eslint-disable-next-line @next/next/no-img-element -- remote Spotify CDN art, already sized
    <img src={src} alt="" className={cn("object-cover", className)} />
  ) : (
    <span aria-hidden className={cn("album-fallback", className)} />
  );

/** The commit icon with a live ping: Badry's "working on it" animation. */
const CommitPulse = ({ size }: { size: "sm" | "lg" }) => (
  <span
    className={cn(
      "relative flex shrink-0 items-center justify-center bg-[#1f1410] text-[#fb923c]",
      size === "sm" ? "size-7 rounded-[8px]" : "size-14 rounded-[14px]",
    )}
  >
    <GitCommitHorizontal className={size === "sm" ? "size-4" : "size-[26px]"} />
    <span aria-hidden className={cn("absolute flex", size === "sm" ? "-top-0.5 -right-0.5 size-2" : "top-1.5 right-1.5 size-2.5")}>
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#fb923c] opacity-70" />
      <span className="relative inline-flex size-full rounded-full border border-black bg-[#fb923c]" />
    </span>
  </span>
);

/**
 * Status/Idle, Status/Coding and Status/Now Playing (desktop top bar), drawn
 * as a Dynamic Island: the pill itself morphs into the expanded card.
 * Coding wins over music (Spotify still has its own Now Playing card), music
 * over the idle status.
 */
export const StatusPill = ({ status }: { status: StatusInfo }) => {
  const t = useTranslations("Shell");
  const { playing } = useNowPlaying();
  const coding = useNowCoding();
  const kind = coding ? "coding" : playing ? "music" : "idle";
  const [openState, setOpen] = useState(false);
  const open = openState && kind !== "idle";
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => setOpen((o) => !o);

  // A mouse opens the island on hover (with a short intent delay) and closes it on leave;
  // touch and keyboard use the button.
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const onPointerEnter = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setOpen(true), 120);
  };
  const onPointerLeave = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setOpen(false), 250);
  };
  const border =
    kind === "music" ? "#1DB95466" : kind === "coding" ? (coding?.private ? "#2a2a30" : "#fb923c4d") : "#24242a";

  let content: ReactNode;
  let label = t("workingOn");
  if (kind === "music") {
    label = t("nowPlaying");
    content = open ? <MusicCard playing={playing!} onCollapse={toggle} /> : <MusicCompact playing={playing!} onToggle={toggle} />;
  } else if (kind === "coding") {
    content = open ? <CodingCard coding={coding!} onCollapse={toggle} /> : <CodingCompact coding={coding!} onToggle={toggle} />;
  } else {
    content = (
      <div className="flex h-[38px] items-center gap-2.5 px-4 font-mono text-[12px] whitespace-nowrap text-[#a1a1aa]">
        <span
          aria-hidden
          className={cn("size-2 rounded-full", status.openToWork ? "bg-[#22C55E] shadow-[0_0_0_3px_#22c55e26]" : "bg-[#6b6b74]")}
        />
        <span>
          {status.text}
          <span className="max-sm:hidden">
            {" "}
            <span className="text-[#6b6b74]">·</span> {status.city} <LiveClock timeZone={status.timezone} /> {status.timezoneLabel}
          </span>
        </span>
      </div>
    );
  }

  return (
    <div ref={root} className="relative h-10" onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
      <Island open={open} border={border} label={open ? label : undefined} contentKey={`${kind}-${open}`}>
        {content}
      </Island>
    </div>
  );
};

/**
 * Black capsule that animates its own width, height and radius to whatever
 * its content measures, so compact ↔ expanded morphs instead of popping.
 */
const Island = ({
  open,
  border,
  label,
  contentKey,
  children,
}: {
  open: boolean;
  border: string;
  label?: string;
  contentKey: string;
  children: ReactNode;
}) => {
  const inner = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const measure = () => setSize({ w: el.offsetWidth + 2, h: el.offsetHeight + 2 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
    // The content div remounts per state, so observe the new one.
  }, [contentKey]);

  return (
    <div
      role={open ? "dialog" : undefined}
      aria-label={label}
      className={cn(
        "absolute top-0 left-1/2 z-50 -translate-x-1/2 overflow-hidden border bg-black text-[#f4f4f5]",
        size && "transition-[width,height,border-radius,box-shadow] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
        open ? "rounded-[32px] shadow-[0_24px_60px_#00000099]" : "rounded-[20px]",
      )}
      style={{ borderColor: border, width: size?.w, height: size?.h }}
    >
      <div ref={inner} key={contentKey} className="island-in w-max">
        {children}
      </div>
    </div>
  );
};

const CompactButton = ({ onToggle, label, children }: { onToggle: () => void; label: string; children: ReactNode }) => (
  <button
    type="button"
    aria-expanded={false}
    aria-label={label}
    onClick={onToggle}
    className="flex h-[38px] max-w-[min(460px,calc(100vw-240px))] items-center gap-2.5 pr-3.5 pl-[5px] text-left text-[13px] whitespace-nowrap"
  >
    {children}
  </button>
);

const CollapseButton = ({ onCollapse }: { onCollapse: () => void }) => {
  const t = useTranslations("Shell");
  return (
    <button
      type="button"
      aria-label={t("collapse")}
      onClick={onCollapse}
      className="-mt-1 -mr-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#1a1a1e] text-[#a1a1aa] hover:text-[#f4f4f5]"
    >
      <ChevronUp className="size-3.5" />
    </button>
  );
};

const CardHeader = ({
  art,
  eyebrow,
  eyebrowColor,
  title,
  sub,
  onCollapse,
}: {
  art: ReactNode;
  eyebrow: string;
  eyebrowColor: string;
  title: string;
  sub: ReactNode;
  onCollapse: () => void;
}) => (
  <div className="flex items-start gap-3.5">
    {art}
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="font-mono text-[10px] tracking-[1px] uppercase" style={{ color: eyebrowColor }}>
        {eyebrow}
      </span>
      <span className="truncate text-[16px] font-semibold">{title}</span>
      <span className="line-clamp-2 text-[13px] leading-[18px] text-[#a1a1aa]">{sub}</span>
    </div>
    <CollapseButton onCollapse={onCollapse} />
  </div>
);

/* ── Coding ─────────────────────────────────────────────── */

const CodingCompact = ({ coding, onToggle }: { coding: Coding; onToggle: () => void }) => {
  const t = useTranslations("Shell");
  const now = useMinuteClock();
  const message = coding.private ? null : coding.commits[0]?.message;
  return (
    <CompactButton onToggle={onToggle} label={t("workingOn")}>
      {coding.private ? (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#1a1a1e] text-[#a1a1aa]">
          <Lock className="size-[15px]" />
        </span>
      ) : (
        <CommitPulse size="sm" />
      )}
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate font-semibold sm:shrink-0">{coding.repo}</span>
        {message && (
          <>
            <span className="text-[#6b6b74] max-sm:hidden">·</span>
            <span className="truncate text-[#a1a1aa] max-sm:hidden">{message}</span>
          </>
        )}
      </span>
      <span className="shrink-0 font-mono text-[11px]" style={{ color: coding.private ? "#8b8b93" : CODING }}>
        {shortAgo(coding.pushedAt, now)}
      </span>
    </CompactButton>
  );
};

const CommitTrack = ({ times, highlight, now, right }: { times: string[]; highlight: number; now: number; right: string }) => {
  const t = useTranslations("Shell");
  const locale = useLocale();
  return (
    <div className="flex items-center gap-2.5 font-mono text-[10px] text-[#8b8b93]">
      <span className="shrink-0 whitespace-nowrap">{times[highlight] ? longAgo(times[highlight], now, locale) : ""}</span>
      <span role="img" aria-label={t("commitsTrack")} className="relative h-1 flex-1 rounded-[2px] bg-[#26262b]">
        {times.map((at, i) => (
          <span
            key={`${at}-${i}`}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
            // Evenly spaced like a playlist, newest on the right.
            style={{ left: `${times.length > 1 ? 96 - (i / (times.length - 1)) * 92 : 96}%` }}
          >
            {i === highlight && i === 0 && (
              <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-[#fb923c] opacity-60" />
            )}
            <span
              className={cn("relative block rounded-full transition-colors", i === highlight ? "size-2 bg-[#fb923c]" : "size-1.5 bg-[#4a4a52]")}
            />
          </span>
        ))}
      </span>
      <span className="shrink-0 text-right whitespace-nowrap">{right}</span>
    </div>
  );
};

const CodingCard = ({ coding, onCollapse }: { coding: Coding; onCollapse: () => void }) => {
  const t = useTranslations("Shell");
  const now = useMinuteClock();
  const [idx, setIdx] = useState(0);

  if (coding.private) {
    return (
      <div className="flex w-[min(380px,calc(100vw-32px))] flex-col gap-4 p-[18px]">
        <CardHeader
          art={
            <span className="flex size-14 shrink-0 items-center justify-center rounded-[14px] bg-[#1a1a1e] text-[#a1a1aa]">
              <Lock className="size-6" />
            </span>
          }
          eyebrow={t("nowCoding")}
          eyebrowColor={CODING}
          title={coding.repo}
          sub={t("privateNote")}
          onCollapse={onCollapse}
        />
        <CommitTrack times={coding.times} highlight={0} now={now} right={t("commitsInWindow", { count: coding.count })} />
      </div>
    );
  }

  const commits = coding.commits;
  const commit = commits[idx];
  const navButton = "flex size-11 items-center justify-center rounded-full text-[#f4f4f5] transition-colors disabled:text-[#3a3a40]";

  return (
    <div className="flex w-[min(400px,calc(100vw-32px))] flex-col gap-4 p-[18px]">
      <CardHeader
        art={<CommitPulse size="lg" />}
        eyebrow={t("nowCoding")}
        eyebrowColor={CODING}
        title={coding.repo}
        sub={commit?.message ?? t("pushedTo", { branch: coding.branch })}
        onCollapse={onCollapse}
      />
      <CommitTrack
        times={coding.times}
        highlight={idx}
        now={now}
        right={commits.length ? t("commitsInWindow", { count: commits.length }) : ""}
      />
      <div className="flex items-center justify-between">
        <span className="flex w-24 min-w-0 items-center gap-1.5 font-mono text-[11px] text-[#8b8b93]">
          <GitBranch className="size-[13px] shrink-0" />
          <span className="truncate">{coding.branch}</span>
        </span>
        <div className="flex items-center gap-[18px]">
          <button
            type="button"
            aria-label={t("olderCommit")}
            disabled={idx >= commits.length - 1}
            onClick={() => setIdx((i) => Math.min(commits.length - 1, i + 1))}
            className={navButton}
          >
            <ChevronLeft className="size-6" strokeWidth={2.4} />
          </button>
          <a
            href={commit?.url ?? coding.repoUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={commit ? t("openCommit") : t("openRepo")}
            className="flex size-12 items-center justify-center rounded-full bg-[#f4f4f5] text-black transition-transform hover:scale-105"
          >
            <ArrowUpRight className="size-5" strokeWidth={2.4} />
          </a>
          <button
            type="button"
            aria-label={t("newerCommit")}
            disabled={idx === 0}
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
            className={navButton}
          >
            <ChevronRight className="size-6" strokeWidth={2.4} />
          </button>
        </div>
        <span className="w-24 text-right font-mono text-[11px] text-[#8b8b93]">
          {commits.length ? `${idx + 1} / ${commits.length}` : ""}
        </span>
      </div>
    </div>
  );
};

/* ── Music ──────────────────────────────────────────────── */

const MusicCompact = ({ playing, onToggle }: { playing: Playing; onToggle: () => void }) => {
  const t = useTranslations("Shell");
  return (
    <CompactButton onToggle={onToggle} label={t("nowPlaying")}>
      <AlbumArt src={playing.albumArt} className="size-7 shrink-0 rounded-full" />
      <Equalizer />
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate font-semibold">{playing.title}</span>
        <span className="text-[#6b6b74] max-sm:hidden">·</span>
        <span className="truncate text-[#a1a1aa] max-sm:hidden">{playing.artist}</span>
      </span>
    </CompactButton>
  );
};

const MusicCard = ({ playing, onCollapse }: { playing: Playing; onCollapse: () => void }) => {
  const t = useTranslations("Shell");
  const progress = playing.durationMs ? playing.progressMs / playing.durationMs : 0;
  return (
    <div className="flex w-[min(400px,calc(100vw-32px))] flex-col gap-4 p-[18px]">
      <CardHeader
        art={<AlbumArt src={playing.albumArt} className="size-14 shrink-0 rounded-[14px]" />}
        eyebrow={t("nowPlaying")}
        eyebrowColor="#1DB954"
        title={playing.title}
        sub={playing.artist}
        onCollapse={onCollapse}
      />
      <div className="flex items-center gap-2.5 font-mono text-[10px] text-[#8b8b93]">
        <span className="w-9 shrink-0">{formatMs(playing.progressMs)}</span>
        <span className="h-1 flex-1 overflow-hidden rounded-[2px] bg-[#26262b]">
          <span
            className="block h-full rounded-[2px] bg-[#1DB954] transition-[width] duration-1000 ease-linear"
            style={{ width: `${progress * 100}%` }}
          />
        </span>
        <span className="w-9 shrink-0 text-right">−{formatMs(Math.max(0, playing.durationMs - playing.progressMs))}</span>
      </div>
      <div className="flex gap-2">
        <ListenAlongButton className="h-11 flex-1 text-[14px]" />
        {playing.url && (
          <a
            href={playing.url}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center gap-2 rounded-full border border-[#2a2a30] px-4 text-[14px] text-[#f4f4f5] hover:bg-[#1a1a1e]"
          >
            <ExternalLink className="size-[15px] text-[#a1a1aa]" />
            {t("spotify")}
          </a>
        )}
      </div>
    </div>
  );
};
