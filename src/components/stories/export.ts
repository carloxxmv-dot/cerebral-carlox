"use client";

import { drawStory, type Assets } from "./render";
import { H, W, type StoryDoc } from "./types";


export const STORY_VIDEO_MAX_S = 60;

function canvas(): HTMLCanvasElement {
  return Object.assign(document.createElement("canvas"), { width: W, height: H });
}

export async function exportImage(doc: StoryDoc, assets: Assets, type: "image/png" | "image/jpeg"): Promise<Blob> {
  const c = canvas();
  const ctx = c.getContext("2d")!;
  drawStory(ctx, doc, { scale: 1, assets });
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo generar la imagen."))), type, 0.95));
}

export async function exportVideo(doc: StoryDoc, assets: Assets, file: Blob, onProgress: (f: number) => void, signal?: AbortSignal): Promise<Blob> {
  if (doc.bg.kind !== "media" || doc.bg.media !== "video") throw new Error("La historia no tiene vídeo.");
  const bg = doc.bg;
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const duration = await input.computeDuration();
    const end = Math.min(duration, STORY_VIDEO_MAX_S);

    const overlay = canvas();
    drawStory(overlay.getContext("2d")!, doc, { scale: 1, assets, only: "overlay" });

    const out = canvas();
    const octx = out.getContext("2d")!;
    const frame = document.createElement("canvas");
    const fctx = frame.getContext("2d")!;

    const audioTrack = await input.getPrimaryAudioTrack().catch(() => null);
    const keepAudio = !!audioTrack && !bg.muted;
    if (keepAudio && !(await mb.canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48000, bitrate: 192_000 }))) {
      const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
      registerAacEncoder();
    }
    if (!(await mb.canEncodeVideo("avc", { width: W, height: H, bitrate: 8_000_000 }))) {
      throw new Error("Este navegador no puede generar vídeo H.264. Usa Chrome o Safari actualizados.");
    }

    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
    const conversion = await mb.Conversion.init({
      input, output, tracks: "primary", showWarnings: false,
      trim: { start: 0, end },
      video: {
        codec: "avc", bitrate: 8_000_000, frameRate: 30, forceTranscode: true,
        processedWidth: W, processedHeight: H,
        process: (sample) => {
          const dw = sample.displayWidth, dh = sample.displayHeight;
          if (frame.width !== dw || frame.height !== dh) { frame.width = dw; frame.height = dh; }
          sample.draw(fctx, 0, 0, dw, dh);
          const frameAssets: Assets = (k) => (k === bg.asset ? { src: frame, w: dw, h: dh } : assets(k));
          octx.setTransform(1, 0, 0, 1, 0, 0);
          drawStory(octx, doc, { scale: 1, assets: frameAssets, only: "background" });
          octx.setTransform(1, 0, 0, 1, 0, 0);
          octx.drawImage(overlay, 0, 0);
          return out;
        },
      },
      audio: keepAudio ? { codec: "aac", numberOfChannels: 2, sampleRate: 48000, bitrate: 192_000 } : { discard: true },
    });
    if (!conversion.isValid) throw new Error("No se puede convertir este vídeo en este navegador.");
    conversion.onProgress = (p) => onProgress(Math.min(1, Math.max(0, p)));
    signal?.addEventListener("abort", () => { void conversion.cancel(); });
    await conversion.execute();
    const buf = output.target.buffer;
    if (!buf) throw new Error("La exportación no produjo ningún archivo.");
    return new Blob([buf], { type: "video/mp4" });
  } finally {
    input.dispose?.();
  }
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const storyFileName = (ext: string) => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `historia-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${ext}`;
};
