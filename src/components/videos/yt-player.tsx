"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Button } from "@/components/bc";

interface YouTubePlayer {
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getIframe(): HTMLIFrameElement;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  destroy(): void;
}
interface YouTubeEvent { target: YouTubePlayer; data: number }
interface YouTubeApi {
  Player: new (element: HTMLElement, options: {
    host: string; videoId: string; width: string; height: string;
    playerVars: Record<string, string | number>;
    events: { onReady: (event: YouTubeEvent) => void; onStateChange: (event: YouTubeEvent) => void; onError: (event: YouTubeEvent) => void };
  }) => YouTubePlayer;
}
type YouTubeWindow = Window & { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void };

let apiPromise: Promise<YouTubeApi> | null = null;

function loadApi(): Promise<YouTubeApi> {
  const browser = window as YouTubeWindow;
  if (browser.YT?.Player) return Promise.resolve(browser.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<YouTubeApi>((resolve, reject) => {
    const previous = browser.onYouTubeIframeAPIReady;
    const script = document.createElement("script");
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      browser.onYouTubeIframeAPIReady = previous;
      if (error || !browser.YT?.Player) {
        script.remove();
        reject(error ?? new Error("El reproductor no está disponible."));
      } else resolve(browser.YT);
    };
    const timeout = window.setTimeout(() => finish(new Error("YouTube no ha respondido. Comprueba tu conexión e inténtalo otra vez.")), 15000);
    browser.onYouTubeIframeAPIReady = () => { try { previous?.(); } finally { finish(); } };
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => finish(new Error("No se ha podido cargar YouTube. Comprueba la conexión o el bloqueo de contenido."));
    document.head.appendChild(script);
  }).catch((error: unknown) => { apiPromise = null; throw error; });
  return apiPromise;
}

export interface YtPlayerHandle {
  time: () => number;
  seek: (seconds: number) => void;
}

export const YtPlayer = forwardRef<YtPlayerHandle, {
  videoId: string;
  start?: number;
  title: string;
  onProgress: (seconds: number, duration: number) => void;
  onReadyChange?: (ready: boolean) => void;
}>(function YtPlayer({ videoId, start = 0, title, onProgress, onReadyChange }, ref) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const callbacks = useRef({ onProgress, onReadyChange });
  callbacks.current = { onProgress, onReadyChange };
  const [initialStart] = useState(start);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useImperativeHandle(ref, () => ({
    time: () => playerRef.current?.getCurrentTime?.() ?? initialStart,
    seek: (seconds) => {
      playerRef.current?.seekTo(Math.max(0, seconds), true);
      playerRef.current?.playVideo();
    },
  }), [initialStart]);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    let hasPlayed = false;
    let ended = false;
    setError(null);
    callbacks.current.onReadyChange?.(false);
    const report = () => {
      const player = playerRef.current;
      if (!player || !hasPlayed) return;
      const duration = player.getDuration?.() ?? 0;
      const seconds = ended ? 0 : player.getCurrentTime?.() ?? initialStart;
      if (Number.isFinite(seconds) && Number.isFinite(duration)) callbacks.current.onProgress(Math.max(0, seconds), Math.max(0, duration));
    };
    const clearTimer = () => { if (timer !== null) clearInterval(timer); timer = null; };
    void loadApi().then((api) => {
      if (disposed || !hostRef.current) return;
      const mount = document.createElement("div");
      hostRef.current.replaceChildren(mount);
      playerRef.current = new api.Player(mount, {
        host: "https://www.youtube-nocookie.com", videoId, width: "100%", height: "100%",
        playerVars: { rel: 0, playsinline: 1, iv_load_policy: 3, start: Math.floor(initialStart), origin: window.location.origin },
        events: {
          onReady: ({ target }) => {
            if (disposed) return;
            target.getIframe().title = title;
            target.getIframe().referrerPolicy = "strict-origin-when-cross-origin";
            callbacks.current.onReadyChange?.(true);
          },
          onStateChange: ({ data }) => {
            if (disposed) return;
            clearTimer();
            if (data === 1) { hasPlayed = true; ended = false; timer = setInterval(report, 10000); }
            else if (data === 0 || data === 2) { ended = data === 0; report(); }
          },
          onError: () => {
            if (disposed) return;
            clearTimer();
            callbacks.current.onReadyChange?.(false);
            setError("Este vídeo no se puede reproducir aquí. Puede ser privado, haber sido retirado o no permitir la reproducción insertada. Ábrelo en YouTube.");
          },
        },
      });
    }).catch((reason: unknown) => { if (!disposed) setError(reason instanceof Error ? reason.message : "No se ha podido cargar el reproductor."); });
    const hide = () => { if (document.visibilityState === "hidden") report(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", report);
    return () => {
      disposed = true;
      clearTimer();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", report);
      report();
      try { playerRef.current?.destroy(); } catch { playerRef.current = null; }
      playerRef.current = null;
    };
  }, [videoId, initialStart, title, attempt]);

  return <div className="space-y-3">
    <div className="relative aspect-video min-h-[200px] overflow-hidden rounded-card bg-surface-inset"><div ref={hostRef} className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full" /></div>
    {error && <div role="alert" className="space-y-2 text-ink-red"><p>{error}</p><Button onClick={() => setAttempt((value) => value + 1)}>Reintentar reproductor</Button></div>}
  </div>;
});
