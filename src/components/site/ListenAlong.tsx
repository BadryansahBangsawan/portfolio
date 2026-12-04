"use client";

import { Headphones, Music, Square, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { useNowPlaying } from "./useNowPlaying";

// Minimal types for the Spotify iFrame API (open.spotify.com/embed/iframe-api).
type PlaybackUpdate = { isPaused: boolean; isBuffering: boolean; duration: number; position: number };
type Controller = {
  loadUri: (uri: string) => void;
  play: () => void;
  pause: () => void;
  resume: () => void;
  seek: (seconds: number) => void;
  destroy: () => void;
  addListener: (event: "playback_update", cb: (e: { data: PlaybackUpdate }) => void) => void;
};
type IFrameApi = {
  createController: (el: HTMLElement, options: { uri: string; width: string; height: number }, cb: (c: Controller) => void) => void;
};

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: IFrameApi) => void;
  }
}

let api: Promise<IFrameApi> | null = null;
/** Loads the Spotify iFrame API once (only after a visitor asks for it). */
const loadApi = () =>
  (api ??= new Promise<IFrameApi>((resolve) => {
    window.onSpotifyIframeApiReady = resolve;
    const script = document.createElement("script");
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.async = true;
    document.body.appendChild(script);
  }));

/** Re-sync when the embed drifts this far from Badry's position (previews are skipped). */
const DRIFT_MS = 5_000;
const PREVIEW_MS = 31_000;

type ListenAlongContext = { listening: boolean; start: () => void; stop: () => void; prepare: () => void };
const Context = createContext<ListenAlongContext | null>(null);

export const useListenAlong = () => {
  const ctx = use(Context);
  if (!ctx) throw new Error("useListenAlong needs <ListenAlongProvider>");
  return ctx;
};

/**
 * "Listen along": a Spotify embed that follows whatever Badry is playing:
 * same track, same position, pausing when he pauses. Lives in the site
 * layout so it keeps playing across page navigations.
 */
export const ListenAlongProvider = ({ children }: { children: ReactNode }) => {
  const t = useTranslations("Shell");
  const { playing } = useNowPlaying();
  const [listening, setListening] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller | null>(null);
  const loadedUri = useRef<string | null>(null);
  const lastSeek = useRef(0);
  // Latest target, read from the embed's playback events.
  const target = useRef(playing);
  useEffect(() => {
    target.current = playing;
  });

  const stop = useCallback(() => {
    controller.current?.destroy();
    controller.current = null;
    loadedUri.current = null;
    if (host.current) host.current.replaceChildren();
    setListening(false);
  }, []);

  const start = useCallback(() => setListening(true), []);
  const prepare = useCallback(() => void loadApi(), []);

  // Create the embed once listening starts. Spotify replaces the element it
  // is given, so it gets a child node React doesn't manage.
  const uri = playing?.uri ?? null;
  const hasTrack = !!uri;
  useEffect(() => {
    if (!listening || controller.current || !host.current || !target.current?.uri) return;
    let cancelled = false;
    const el = document.createElement("div");
    host.current.replaceChildren(el);
    const first = target.current.uri;
    loadApi().then((spotify) => {
      if (cancelled) return;
      spotify.createController(el, { uri: first, width: "100%", height: 80 }, (c) => {
        if (cancelled) return c.destroy();
        controller.current = c;
        loadedUri.current = first;
        c.addListener("playback_update", ({ data }) => {
          const now = target.current;
          if (!now || data.isBuffering || data.isPaused || data.duration < PREVIEW_MS) return;
          if (Math.abs(data.position - now.progressMs) > DRIFT_MS && Date.now() - lastSeek.current > 10_000) {
            lastSeek.current = Date.now();
            c.seek(Math.floor(now.progressMs / 1000));
          }
        });
        c.play();
      });
    });
    return () => {
      cancelled = true;
    };
  }, [listening, hasTrack]);

  // Follow Badry: new track → load it, pause → pause, resume → resume.
  useEffect(() => {
    const c = controller.current;
    if (!listening || !c) return;
    if (!uri) return c.pause();
    if (uri !== loadedUri.current) {
      loadedUri.current = uri;
      lastSeek.current = 0;
      c.loadUri(uri);
      c.play();
    } else {
      c.resume();
    }
  }, [listening, uri]);

  return (
    <Context value={{ listening, start, stop, prepare }}>
      {children}
      <div
        hidden={!listening}
        role="region"
        aria-label={t("listeningAlong")}
        className="fixed right-4 bottom-[92px] left-4 z-40 flex flex-col gap-2.5 rounded-[18px] border border-border bg-surface p-3 shadow-[0_20px_48px_#00000080] sm:right-auto sm:w-[340px] lg:bottom-6 lg:left-6"
      >
        <div className="flex items-center gap-2">
          <Music className="size-3.5 text-[#1DB954]" />
          <span className="flex-1 font-mono text-[10px] tracking-[1px] text-[#1DB954] uppercase">
            {playing ? t("listeningAlong") : t("hostPaused")}
          </span>
          <button type="button" onClick={stop} aria-label={t("stopListening")} className="text-text-3 hover:text-text">
            <X className="size-4" />
          </button>
        </div>
        <div ref={host} className="h-20 overflow-hidden rounded-[12px] bg-surface-2" />
        <p className="font-mono text-[10px] leading-[1.5] text-text-3">{t("listenAlongHint")}</p>
      </div>
    </Context>
  );
};

/** Toggle button for the now-playing popover and the Spotify cards. */
export const ListenAlongButton = ({ className }: { className?: string }) => {
  const t = useTranslations("Shell");
  const { listening, start, stop, prepare } = useListenAlong();
  return (
    <button
      type="button"
      onPointerEnter={prepare}
      onFocus={prepare}
      onClick={listening ? stop : start}
      aria-pressed={listening}
      className={cn(
        "flex h-10 items-center justify-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-opacity hover:opacity-90",
        listening ? "border border-border text-text" : "bg-[#1DB954] text-[#0A0A0B]",
        className,
      )}
    >
      {listening ? <Square className="size-3.5" /> : <Headphones className="size-[15px]" />}
      {listening ? t("stopListening") : t("listenAlong")}
    </button>
  );
};
