"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { askConfirm, Button, cx } from "@/components/bc";
import { useWorkspace } from "@/lib/local/store";
import { saveMedia } from "@/lib/local/media";

import { PostComposer } from "@/components/workspace/social";

import { GRADIENTS, mix, rgbToHex } from "./colors";
import { draftAssetsForDocument, loadDraft, restoreDraftAssets, saveDraft, type Draft } from "./draft-store";
import { DrawMode, type DrawSettings } from "./draw-mode";
import { downloadBlob, exportImage, exportVideo, storyFileName, STORY_VIDEO_MAX_S } from "./export";
import { loadStoryFonts } from "./fonts";
import { coverScale, drawStory, elementSize, hitTest, type Assets } from "./render";
import { VARIANTS } from "./stickers";
import { NEEDS_INPUT, newSticker, StickerEditor, StickerTray } from "./sticker-tray";
import { TextEditor } from "./text-editor";
import { emptyStory, H, newId, storyPixels, W, type Background, type PhotoEl, type StickerEl, type StickerType, type StoryDoc, type StoryElement, type TextEl } from "./types";
import {
  GlyphChevronDown, GlyphDownload, GlyphDraw, GlyphPhoto, GlyphSend, GlyphSoundOff, GlyphSoundOn, GlyphSticker, GlyphTrash, GlyphX,
} from "./ui";


interface Loaded { kind: "image" | "video"; blob: Blob; url: string; el: HTMLImageElement | HTMLVideoElement; w: number; h: number }
type Mode = "main" | "text" | "draw" | "stickers" | "sticker";
type Target = { kind: "el"; id: string } | { kind: "bg" } | { kind: "none" };
type T4 = { x: number; y: number; scale: number; rotation: number };

const MEDIA_TYPES = "image/jpeg,image/png,image/webp,image/gif,image/heic,video/mp4,video/quicktime,video/webm";
const PHOTO_SHAPES: PhotoEl["shape"][] = ["rounded", "circle", "heart", "star", "rect"];
const SNAP = 14;

async function loadAsset(kind: "image" | "video", blob: Blob): Promise<Loaded> {
  const url = URL.createObjectURL(blob);
  try {
  if (kind === "image") {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { kind, blob, url, el: img, w: img.naturalWidth, h: img.naturalHeight };
  }
  const v = document.createElement("video");
  v.src = url; v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
  await new Promise<void>((res, rej) => {
    const timer = window.setTimeout(() => { v.pause(); v.removeAttribute("src"); v.load(); rej(new Error("El vídeo no ha podido cargarse. Reintenta o descarga su archivo original para abrirlo en otro navegador.")); }, 15000);
    v.onloadeddata = () => { window.clearTimeout(timer); res(); };
    v.onerror = () => { window.clearTimeout(timer); rej(new Error("Este navegador no puede leer el vídeo. Puedes descargar el archivo original y probar en otro navegador.")); };
  });
  void v.play().catch(() => undefined);
  return { kind, blob, url, el: v, w: v.videoWidth, h: v.videoHeight };
  } catch (error) { URL.revokeObjectURL(url); throw error; }
}

function releaseAsset(asset: Loaded) {
  URL.revokeObjectURL(asset.url);
  if (asset.el instanceof HTMLVideoElement) { asset.el.pause(); asset.el.removeAttribute("src"); asset.el.load(); }
}

function edgeColors(src: CanvasImageSource): { top: string; bottom: string } {
  const c = document.createElement("canvas");
  c.width = 24; c.height = 24;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, 24, 24);
  const avg = (y0: number) => {
    const d = ctx.getImageData(0, y0, 24, 3).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4;
    return mix(rgbToHex(r / n, g / n, b / n), "#000000", 0.12);
  };
  return { top: avg(0), bottom: avg(21) };
}

const transformOf = (doc: StoryDoc, t: Target): T4 | null => {
  if (t.kind === "el") { const e = doc.elements.find((x) => x.id === t.id); return e ? { x: e.x, y: e.y, scale: e.scale, rotation: e.rotation } : null; }
  if (t.kind === "bg" && doc.bg.kind === "media") return { x: doc.bg.x, y: doc.bg.y, scale: doc.bg.scale, rotation: doc.bg.rotation };
  return null;
};
const withTransform = (doc: StoryDoc, t: Target, v: T4): StoryDoc => {
  if (t.kind === "el") return { ...doc, elements: doc.elements.map((e) => (e.id === t.id ? { ...e, ...v } : e)) };
  if (t.kind === "bg" && doc.bg.kind === "media") return { ...doc, bg: { ...doc.bg, ...v } };
  return doc;
};
const hasContent = (d: StoryDoc) => d.bg.kind === "media" || d.elements.length > 0 || d.strokes.length > 0;

export function StoriesBuilder() {
  const workspace = useWorkspace();
  const ig = { avatarUrl: "" };

  const [doc, setDocState] = useState<StoryDoc>(emptyStory);
  const docRef = useRef(doc);
  const lastSavedDoc = useRef<StoryDoc | null>(null);
  const past = useRef<StoryDoc[]>([]);
  const future = useRef<StoryDoc[]>([]);
  const dirty = useRef(true);
  const setDoc = useCallback((n: StoryDoc) => { docRef.current = n; setDocState(n); dirty.current = true; }, []);
  const commit = useCallback((n: StoryDoc, before: StoryDoc = docRef.current) => {
    if (n === before) return;
    past.current.push(before);
    if (past.current.length > 80) past.current.shift();
    future.current = [];
    setDoc(n);
  }, [setDoc]);
  const undo = useCallback(() => { const p = past.current.pop(); if (p) { future.current.push(docRef.current); setDoc(p); } }, [setDoc]);
  const redo = useCallback(() => { const f = future.current.pop(); if (f) { past.current.push(docRef.current); setDoc(f); } }, [setDoc]);

  const assetMap = useRef(new Map<string, Loaded>());
  const assets: Assets = useCallback((k) => { const a = assetMap.current.get(k); return a ? { src: a.el, w: a.w, h: a.h } : null; }, []);
  const addAsset = useCallback(async (kind: "image" | "video", blob: Blob, key = newId()) => {
    const a = await loadAsset(kind, blob);
    assetMap.current.set(key, a);
    dirty.current = true;
    return { key, a };
  }, []);

  const [phase, setPhase] = useState<"loading" | "start" | "edit" | "recovery-error">("loading");
  const canPersist = useRef(false);
  const originalDraft = useRef<Draft | null>(null);
  const [recoveryAttempt, setRecoveryAttempt] = useState(0);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const saveVersion = useRef(0);
  const pendingSave = useRef(false);
  const [mode, setMode] = useState<Mode>("main");
  const [textDraft, setTextDraft] = useState<{ el: TextEl; isNew: boolean } | null>(null);
  const [stickerDraft, setStickerDraft] = useState<{ el: StickerEl | PhotoEl; isNew: boolean } | null>(null);
  const [drawSettings, setDrawSettings] = useState<DrawSettings>({ tool: "pen", color: "#FFFFFF", width: 26 });
  const [lang, setLang] = useState<"es" | "en">("es");
  const [railOpen, setRailOpen] = useState(false);
  const [busy, setBusy] = useState<{ label: string; p: number | null } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [composer, setComposer] = useState<{ media: string[] } | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const lastText = useRef<Pick<TextEl, "font" | "color" | "align" | "bg" | "effect" | "size">>({ font: "classic", color: "#FFFFFF", align: "center", bg: "none", effect: "none", size: 92 });
  const hideId = textDraft && !textDraft.isNew ? textDraft.el.id : stickerDraft && !stickerDraft.isNew ? stickerDraft.el.id : null;
  const hideRef = useRef<string | null>(null);
  hideRef.current = hideId;
  useEffect(() => { dirty.current = true; }, [hideId]);

  const flash = useCallback((m: string) => { setToast(m); window.setTimeout(() => setToast((t) => (t === m ? null : t)), 3200); }, []);

  useEffect(() => {
    let alive = true;
    canPersist.current = false;
    setRecoveryError(null);
    setPhase("loading");
    (async () => {
      try {
      await loadStoryFonts();
      if (!alive) return;
      setFontsReady(true);
      dirty.current = true;
      const d = await loadDraft();
      if (!alive) return;
      if (d) {
        originalDraft.current = d;
        const restored = await restoreDraftAssets(d, asset => loadAsset(asset.kind, asset.blob), releaseAsset);
        if (!alive) { restored.forEach(releaseAsset); return; }
        assetMap.current.forEach(releaseAsset);
        assetMap.current = restored;
        canPersist.current = true;
        lastSavedDoc.current = d.doc;
        setDoc(d.doc);
        setPhase("edit");
      } else { canPersist.current = true; setPhase("start"); }
      } catch (error) {
        if (!alive) return;
        canPersist.current = false;
        setRecoveryError(error instanceof Error ? error.message : "No se pudo recuperar el borrador. El original se conserva sin cambios.");
        setPhase("recovery-error");
      }
    })();
    return () => { alive = false; };
  }, [recoveryAttempt, setDoc]);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const persistDraft = useCallback(() => {
    if (phaseRef.current !== "edit" || !canPersist.current) return;
    const current = docRef.current;
    if (current === lastSavedDoc.current && !pendingSave.current) return;
    try {
      const list = draftAssetsForDocument(current, Array.from(assetMap.current, ([key, asset]) => ({ key, kind: asset.kind, blob: asset.blob })));
      const snapshot = { doc: current, assets: list, savedAt: Date.now() };
      const version = ++saveVersion.current;
      pendingSave.current = true;
      saveQueue.current = saveQueue.current.catch(() => undefined).then(() => saveDraft(snapshot)).then(() => {
        lastSavedDoc.current = snapshot.doc;
        if (version === saveVersion.current) { pendingSave.current = false; setSaveError(null); }
      }).catch(error => { setSaveError(error instanceof Error ? error.message : "No se pudo guardar la historia. Reintenta antes de salir."); });
    } catch (error) { pendingSave.current = true; setSaveError(error instanceof Error ? error.message : "Faltan archivos para guardar la historia."); }
  }, []);
  useEffect(() => {
    if (phase !== "edit") return;
    const timer = window.setTimeout(persistDraft, 700);
    return () => window.clearTimeout(timer);
  }, [doc, phase, persistDraft]);
  useEffect(() => {
    window.addEventListener("pagehide", persistDraft);
    const warn = (event: BeforeUnloadEvent) => { if (pendingSave.current) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("pagehide", persistDraft);
      window.removeEventListener("beforeunload", warn);
      persistDraft();
      assetMap.current.forEach(releaseAsset);
    };
  }, [persistDraft]);

  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLCanvasElement | null>(null);
  const [stageW, setStageW] = useState(360);
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    const ro = new ResizeObserver(() => {
      const w = s.clientWidth;
      setStageW(w);
      const c = canvas.current;
      if (c) {
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        const px = storyPixels(w, dpr); c.width = px.w; c.height = px.h;
        dirty.current = true;
      }
    });
    ro.observe(s);
    return () => ro.disconnect();
  }, [phase]);

  const videoEl = (): HTMLVideoElement | null => {
    const bg = docRef.current.bg;
    if (bg.kind !== "media" || bg.media !== "video") return null;
    const a = assetMap.current.get(bg.asset);
    return a && a.el instanceof HTMLVideoElement ? a.el : null;
  };

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const v = videoEl();
      if (dirty.current || (v && !v.paused)) {
        dirty.current = false;
        const c = canvas.current;
        if (c && c.width) {
          if (!layer.current) layer.current = document.createElement("canvas");
          const ctx = c.getContext("2d")!;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, c.width, c.height);
          drawStory(ctx, docRef.current, { scale: c.width / W, assets, hide: hideRef.current, layer: layer.current });
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [assets]);
  useEffect(() => { dirty.current = true; }, [fontsReady, stageW]);

  useEffect(() => {
    const v = videoEl();
    if (v && doc.bg.kind === "media") v.muted = !!doc.bg.muted;
  });

  const toStory = useCallback((cx: number, cy: number) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H };
  }, []);
  const sampleColor = useCallback((cx: number, cy: number): string | null => {
    const c = canvas.current, s = stage.current;
    if (!c || !s) return null;
    const r = s.getBoundingClientRect();
    const x = Math.round(((cx - r.left) / r.width) * c.width), y = Math.round(((cy - r.top) / r.height) * c.height);
    if (x < 0 || y < 0 || x >= c.width || y >= c.height) return null;
    try { const d = c.getContext("2d")!.getImageData(x, y, 1, 1).data; return rgbToHex(d[0], d[1], d[2]); } catch { return null; }
  }, []);

  const setBackgroundFile = useCallback(async (file: File) => {
    if (!canPersist.current) return;
    const kind = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
    if (!kind) { flash("Usa una foto (JPG, PNG, HEIC) o un vídeo (MP4, MOV)."); return; }
    try {
      const { key, a } = await addAsset(kind, file);
      const { top, bottom } = edgeColors(a.el);
      const tall = a.h / a.w >= (H / W) * 0.94;
      const bg: Background = {
        kind: "media", media: kind, asset: key, natW: a.w, natH: a.h, x: W / 2, y: H / 2,
        scale: tall ? coverScale(a.w, a.h) : 1, rotation: 0, top, bottom,
        durationMs: a.el instanceof HTMLVideoElement && Number.isFinite(a.el.duration) ? Math.round(a.el.duration * 1000) : undefined, muted: false,
      };
      commit({ ...docRef.current, bg });
      setPhase("edit");
      if (kind === "video" && a.el instanceof HTMLVideoElement && a.el.duration > STORY_VIDEO_MAX_S + 0.5) {
        flash(`Instagram admite historias de ${STORY_VIDEO_MAX_S} s: se usarán los primeros ${STORY_VIDEO_MAX_S} s.`);
      }
    } catch (e) {
      flash(e instanceof Error ? e.message : "No se pudo abrir el archivo.");
    }
  }, [addAsset, commit, flash]);

  const bgInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const photoShape = useRef<PhotoEl["shape"]>("rounded");

  const openNewText = useCallback(() => {
    setTextDraft({ isNew: true, el: { id: newId(), kind: "text", text: "", x: W / 2, y: H / 2, scale: 1, rotation: 0, ...lastText.current } });
    setMode("text");
  }, []);
  const finishText = useCallback(() => {
    const d = textDraft;
    setTextDraft(null);
    setMode("main");
    if (!d) return;
    const { font, color, align, bg, effect, size } = d.el;
    lastText.current = { font, color, align, bg, effect, size };
    const blank = !d.el.text.trim();
    const cur = docRef.current;
    if (d.isNew) { if (!blank) commit({ ...cur, elements: [...cur.elements, d.el] }); return; }
    commit(blank
      ? { ...cur, elements: cur.elements.filter((e) => e.id !== d.el.id) }
      : { ...cur, elements: cur.elements.map((e) => (e.id === d.el.id ? d.el : e)) });
  }, [textDraft, commit]);

  const placeNew = useCallback((el: StoryElement) => {
    const n = docRef.current.elements.length % 5;
    return { ...el, x: W / 2 + (n - 2) * 18, y: H / 2 + (n - 2) * 24 };
  }, []);
  const addSticker = useCallback((type: StickerType) => {
    const el = placeNew(newSticker(type, lang)) as StickerEl;
    if (NEEDS_INPUT.has(type)) { setStickerDraft({ el, isNew: true }); setMode("sticker"); return; }
    commit({ ...docRef.current, elements: [...docRef.current.elements, el] });
    setMode("main");
  }, [commit, lang, placeNew]);
  const addEmoji = useCallback((char: string) => {
    commit({ ...docRef.current, elements: [...docRef.current.elements, placeNew({ id: newId(), kind: "emoji", char, x: 0, y: 0, scale: 1, rotation: 0 })] });
    setMode("main");
  }, [commit, placeNew]);
  const addPhotoFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) { flash("El sticker de foto admite imágenes."); return; }
    try {
      const { key } = await addAsset("image", file);
      const el = placeNew({ id: newId(), kind: "photo", asset: key, shape: photoShape.current, x: 0, y: 0, scale: photoShape.current === "frame" ? 0.85 : 0.8, rotation: photoShape.current === "frame" ? -0.06 : 0 }) as PhotoEl;
      if (el.shape === "frame") { setStickerDraft({ el, isNew: true }); setMode("sticker"); return; }
      commit({ ...docRef.current, elements: [...docRef.current.elements, el] });
      setMode("main");
    } catch { flash("No se pudo abrir la imagen."); }
  }, [addAsset, commit, flash, placeNew]);
  const finishSticker = useCallback((save: boolean) => {
    const d = stickerDraft;
    setStickerDraft(null);
    setMode("main");
    if (!d || !save) return;
    const cur = docRef.current;
    commit(d.isNew ? { ...cur, elements: [...cur.elements, d.el] } : { ...cur, elements: cur.elements.map((e) => (e.id === d.el.id ? d.el : e)) });
  }, [stickerDraft, commit]);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const pts = useRef(new Map<number, { x: number; y: number; cx: number; cy: number }>());
  const g = useRef<{ target: Target; before: StoryDoc; base: T4; anchor: Map<number, { x: number; y: number }>; moved: boolean; t0: number; fronted: boolean; overTrash: boolean } | null>(null);
  const [dragging, setDragging] = useState<"el" | "bg" | null>(null);
  const [overTrash, setOverTrash] = useState(false);
  const [guides, setGuides] = useState({ v: false, h: false });
  const [hover, setHover] = useState<string | null>(null);
  const tapTimer = useRef<{ t: number; id: string } | null>(null);
  const finePointer = useMemo(() => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches, []);

  const rebase = () => {
    const s = g.current;
    if (!s) return;
    const t = transformOf(docRef.current, s.target);
    if (t) s.base = { ...t, scale: s.overTrash ? s.base.scale : t.scale };
    s.anchor = new Map(Array.from(pts.current, ([id, p]) => [id, { x: p.x, y: p.y }]));
  };

  const trashHit = (cx: number, cy: number) => {
    const r = stage.current!.getBoundingClientRect();
    return Math.hypot(cx - (r.left + r.width / 2), cy - (r.bottom - 66)) < 36;
  };

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== "main" || e.button > 0) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {   }
    const p = toStory(e.clientX, e.clientY);
    pts.current.set(e.pointerId, { ...p, cx: e.clientX, cy: e.clientY });
    if (pts.current.size === 1) {
      const hit = hitTest(docRef.current, p.x, p.y, assets);
      const target: Target = hit ? { kind: "el", id: hit.id } : docRef.current.bg.kind === "media" ? { kind: "bg" } : { kind: "none" };
      const base = transformOf(docRef.current, target) ?? { x: 0, y: 0, scale: 1, rotation: 0 };
      g.current = { target, before: docRef.current, base, anchor: new Map(), moved: false, t0: performance.now(), fronted: false, overTrash: false };
    }
    rebase();
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = toStory(e.clientX, e.clientY);
    if (!pts.current.has(e.pointerId)) {
      if (finePointer && mode === "main" && !e.buttons) setHover(hitTest(docRef.current, p.x, p.y, assets)?.id ?? null);
      return;
    }
    pts.current.set(e.pointerId, { ...p, cx: e.clientX, cy: e.clientY });
    const s = g.current;
    if (!s || s.target.kind === "none") return;
    const ids = Array.from(s.anchor.keys()).filter((id) => pts.current.has(id));
    if (!ids.length) return;
    let next: T4;
    if (ids.length >= 2) {
      const [a, b] = ids, a0 = s.anchor.get(a)!, b0 = s.anchor.get(b)!, a1 = pts.current.get(a)!, b1 = pts.current.get(b)!;
      const d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y) || 1, d1 = Math.hypot(b1.x - a1.x, b1.y - a1.y);
      const k = d1 / d0, da = Math.atan2(b1.y - a1.y, b1.x - a1.x) - Math.atan2(b0.y - a0.y, b0.x - a0.x);
      const m0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 }, m1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 };
      const vx = s.base.x - m0.x, vy = s.base.y - m0.y;
      const c = Math.cos(da), sn = Math.sin(da);
      let rot = s.base.rotation + da;
      const norm = Math.atan2(Math.sin(rot), Math.cos(rot));
      if (Math.abs(norm) < 0.05) rot -= norm;
      next = { x: m1.x + (vx * c - vy * sn) * k, y: m1.y + (vx * sn + vy * c) * k, scale: Math.max(0.12, Math.min(12, s.base.scale * k)), rotation: rot };
      s.moved = true;
    } else {
      const a0 = s.anchor.get(ids[0])!, a1 = pts.current.get(ids[0])!;
      const dx = a1.x - a0.x, dy = a1.y - a0.y;
      if (!s.moved && Math.hypot(dx, dy) < 10) return;
      s.moved = true;
      next = { ...s.base, x: s.base.x + dx, y: s.base.y + dy };
    }
    let doc0 = docRef.current;
    if (s.target.kind === "el") {
      const id = s.target.id;
      if (!s.fronted) {
        s.fronted = true;
        const el = doc0.elements.find((x) => x.id === id);
        if (el) doc0 = { ...doc0, elements: [...doc0.elements.filter((x) => x.id !== id), el] };
      }
      const gv = Math.abs(next.x - W / 2) < SNAP, gh = Math.abs(next.y - H / 2) < SNAP;
      if (gv) next.x = W / 2;
      if (gh) next.y = H / 2;
      if (gv !== guides.v || gh !== guides.h) setGuides({ v: gv, h: gh });
      const over = pts.current.size === 1 && trashHit(e.clientX, e.clientY);
      s.overTrash = over;
      if (over !== overTrash) setOverTrash(over);
      if (over) next = { ...next, scale: s.base.scale * 0.42 };
      setDragging("el");
    } else setDragging("bg");
    setDoc(withTransform(doc0, s.target, next));
  };

  const tap = (target: Target) => {
    if (target.kind !== "el") { openNewText(); return; }
    const el = docRef.current.elements.find((x) => x.id === target.id);
    if (!el) return;
    if (el.kind === "text") { setTextDraft({ el, isNew: false }); setMode("text"); return; }
    if (el.kind === "photo") {
      if (el.shape === "frame") { setStickerDraft({ el, isNew: false }); setMode("sticker"); return; }
      const next = PHOTO_SHAPES[(PHOTO_SHAPES.indexOf(el.shape) + 1) % PHOTO_SHAPES.length];
      commit({ ...docRef.current, elements: docRef.current.elements.map((x) => (x.id === el.id ? { ...el, shape: next } : x)) });
      return;
    }
    if (el.kind === "sticker") {
      const now = performance.now();
      if (tapTimer.current && tapTimer.current.id === el.id && now - tapTimer.current.t < 320 && NEEDS_INPUT.has(el.type)) {
        tapTimer.current = null;
        undo();
        const orig = docRef.current.elements.find((x) => x.id === el.id);
        if (orig?.kind === "sticker") { setStickerDraft({ el: orig, isNew: false }); setMode("sticker"); }
        return;
      }
      tapTimer.current = { t: now, id: el.id };
      commit({ ...docRef.current, elements: docRef.current.elements.map((x) => (x.id === el.id ? { ...el, variant: (el.variant + 1) % VARIANTS[el.type] } : x)) });
    }
  };

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.delete(e.pointerId);
    const s = g.current;
    if (!s) return;
    if (pts.current.size) { rebase(); return; }
    g.current = null;
    setDragging(null); setGuides({ v: false, h: false }); setOverTrash(false);
    if (!s.moved) {
      if (performance.now() - s.t0 < 500) tap(s.target);
      return;
    }
    if (s.target.kind === "el" && s.overTrash) {
      const id = s.target.id;
      commit({ ...docRef.current, elements: docRef.current.elements.filter((x) => x.id !== id) }, s.before);
      setHover(null);
      return;
    }
    commit(docRef.current, s.before);
  };

  const wheelBefore = useRef<{ doc: StoryDoc; t: number } | null>(null);
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    const targetAt = (cx: number, cy: number): Target => {
      const p = toStory(cx, cy);
      const hit = hitTest(docRef.current, p.x, p.y, assets);
      return hit ? { kind: "el", id: hit.id } : docRef.current.bg.kind === "media" ? { kind: "bg" } : { kind: "none" };
    };
    const finishLater = () => {
      if (wheelBefore.current) window.clearTimeout(wheelBefore.current.t);
      const before = wheelBefore.current?.doc ?? docRef.current;
      wheelBefore.current = { doc: before, t: window.setTimeout(() => { commit(docRef.current, before); wheelBefore.current = null; }, 450) };
    };
    const onWheel = (e: WheelEvent) => {
      if (modeRef.current !== "main") return;
      const t = targetAt(e.clientX, e.clientY);
      const cur = transformOf(docRef.current, t);
      if (!cur) return;
      e.preventDefault();
      finishLater();
      const next = e.shiftKey || e.altKey
        ? { ...cur, rotation: cur.rotation + Math.max(-60, Math.min(60, e.deltaY || e.deltaX)) * 0.004 }
        : { ...cur, scale: Math.max(0.12, Math.min(12, cur.scale * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0035)))) };
      setDoc(withTransform(docRef.current, t, next));
    };
    let gs: { t: Target; base: T4 } | null = null;
    const gStart = (e: Event) => {
      const ge = e as Event & { clientX: number; clientY: number };
      e.preventDefault();
      const t = targetAt(ge.clientX, ge.clientY);
      const base = transformOf(docRef.current, t);
      gs = base ? { t, base } : null;
      if (gs) finishLater();
    };
    const gChange = (e: Event) => {
      const ge = e as Event & { scale: number; rotation: number };
      e.preventDefault();
      if (!gs || modeRef.current !== "main") return;
      finishLater();
      setDoc(withTransform(docRef.current, gs.t, { ...gs.base, scale: Math.max(0.12, gs.base.scale * ge.scale), rotation: gs.base.rotation + (ge.rotation * Math.PI) / 180 }));
    };
    s.addEventListener("wheel", onWheel, { passive: false });
    s.addEventListener("gesturestart", gStart as EventListener);
    s.addEventListener("gesturechange", gChange as EventListener);
    return () => {
      s.removeEventListener("wheel", onWheel);
      s.removeEventListener("gesturestart", gStart as EventListener);
      s.removeEventListener("gesturechange", gChange as EventListener);
    };
  }, [assets, commit, setDoc, toStory, phase]);
  const handleDrag = useRef<{ id: string; cx: number; cy: number; d0: number; a0: number; base: T4; before: StoryDoc } | null>(null);
  const hoverEl = hover ? doc.elements.find((x) => x.id === hover) ?? null : null;
  const box = useMemo(() => {
    if (!hoverEl || dragging || mode !== "main") return null;
    const { w, h } = elementSize(hoverEl, assets);
    const k = stageW / W;
    return { cx: hoverEl.x * k, cy: hoverEl.y * k, w: w * hoverEl.scale * k, h: h * hoverEl.scale * k, rot: hoverEl.rotation };
  }, [hoverEl, dragging, mode, stageW, assets]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable]");
      if (typing || phase !== "edit") return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mode === "main" && (e.key === "Backspace" || e.key === "Delete") && hover) {
        e.preventDefault();
        commit({ ...docRef.current, elements: docRef.current.elements.filter((x) => x.id !== hover) });
        setHover(null);
      }
      if (e.key === "Escape" && mode === "stickers") setMode("main");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, mode, hover, undo, redo, commit]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input, textarea")) return;
      const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith("image/") || x.type.startsWith("video/"));
      if (!f) return;
      e.preventDefault();
      if (phase === "edit" && docRef.current.bg.kind === "media" && f.type.startsWith("image/")) { photoShape.current = "rounded"; void addPhotoFile(f); }
      else void setBackgroundFile(f);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [phase, addPhotoFile, setBackgroundFile]);
  const [dropOver, setDropOver] = useState(false);

  const render = async (purpose: "download" | "publish"): Promise<{ blob: Blob; ext: string; type: string }> => {
    const d = docRef.current;
    if (d.bg.kind === "media" && d.bg.media === "video") {
      const src = assetMap.current.get(d.bg.asset);
      if (!src) throw new Error("No se encuentra el vídeo de fondo.");
      setBusy({ label: "Preparando el vídeo", p: 0 });
      const blob = await exportVideo(d, assets, src.blob, (p) => setBusy({ label: "Preparando el vídeo", p }));
      return { blob, ext: "mp4", type: "video/mp4" };
    }
    setBusy({ label: "Preparando la imagen", p: null });
    const type = purpose === "download" ? "image/png" : "image/jpeg";
    const blob = await exportImage(d, assets, type);
    return { blob, ext: purpose === "download" ? "png" : "jpg", type };
  };
  const download = async () => {
    try {
      const out = await render("download");
      downloadBlob(out.blob, storyFileName(out.ext));
      flash("Historia descargada");
    } catch (e) { flash(e instanceof Error ? e.message : "No se pudo descargar."); }
    finally { setBusy(null); }
  };
  const publish = async () => {
    try {
      const out = await render("publish");
      const file = new File([out.blob], storyFileName(out.ext), { type: out.type });
      if (!workspace.brands.length) throw new Error("Añade tu primera marca en Ajustes antes de guardar una publicación.");
      setBusy({ label: "Guardando archivo", p: 0 });
      const media = await saveMedia(file);
      setComposer({ media: [media] });
    } catch (e) { flash(e instanceof Error ? e.message : "No se pudo preparar la historia."); }
    finally { setBusy(null); }
  };

  const discard = async () => {
    if ((phase === "recovery-error" || hasContent(docRef.current)) && !(await askConfirm({ title: "¿Descartar la historia?", message: "Se eliminará el borrador guardado y sus archivos. Descarga los originales primero si quieres conservarlos.", confirmLabel: "Descartar", cancelLabel: "Conservar", danger: true }))) return;
    const wasAllowed = canPersist.current;
    canPersist.current = false;
    try { await saveQueue.current; await saveDraft(null); }
    catch (error) { canPersist.current = wasAllowed; setSaveError(error instanceof Error ? error.message : "No se pudo eliminar el borrador. Se conserva sin cambios."); return; }
    assetMap.current.forEach(releaseAsset);
    assetMap.current.clear();
    originalDraft.current = null;
    pendingSave.current = false;
    setSaveError(null); setRecoveryError(null);
    canPersist.current = true;
    past.current = []; future.current = [];
    setDoc(emptyStory());
    setMode("main"); setTextDraft(null); setStickerDraft(null);
    setPhase("start");
  };

  const bg = doc.bg;
  const isVideo = bg.kind === "media" && bg.media === "video";
  const chromeHidden = !!dragging;


  const railItems: { key: string; label: string; icon: React.ReactNode; onClick: () => void; show?: boolean }[] = [
    { key: "text", label: "Texto", icon: <span className="text-[21px] font-semibold leading-none tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">Aa</span>, onClick: openNewText },
    { key: "stickers", label: "Stickers", icon: <GlyphSticker />, onClick: () => setMode("stickers") },
    { key: "draw", label: "Dibujar", icon: <GlyphDraw />, onClick: () => setMode("draw") },
    {
      key: "bg", label: "Fondo", show: bg.kind === "gradient", onClick: () => bg.kind === "gradient" && commit({ ...doc, bg: { kind: "gradient", index: (bg.index + 1) % GRADIENTS.length } }),
      icon: <span className="h-[24px] w-[24px] rounded-full border-2 border-white shadow-[0_1px_3px_rgba(0,0,0,0.4)]" style={bg.kind === "gradient" ? { background: `linear-gradient(160deg, ${GRADIENTS[(bg.index + 1) % GRADIENTS.length].join(",")})` } : undefined} />,
    },
    {
      key: "sound", label: bg.kind === "media" && bg.muted ? "Activar sonido" : "Silenciar", show: isVideo,
      onClick: () => bg.kind === "media" && commit({ ...doc, bg: { ...bg, muted: !bg.muted } }),
      icon: bg.kind === "media" && bg.muted ? <GlyphSoundOff /> : <GlyphSoundOn />,
    },
    { key: "photo", label: "Cambiar fondo", onClick: () => bgInput.current?.click(), icon: <GlyphPhoto /> },
    { key: "save", label: "Guardar", onClick: download, icon: <GlyphDownload /> },
  ];

  if (phase === "recovery-error") return <div className="space-y-4 rounded-card bg-surface-panel p-panel">
    <h2 className="text-h2 font-semibold">No se ha podido recuperar la historia</h2>
    <p role="alert" className="text-ink-red">{recoveryError}</p>
    <p className="text-text-muted">El borrador guardado y sus archivos no se han sobrescrito. Prueba de nuevo o conserva los originales antes de descartarlo.</p>
    {saveError && <p role="alert" className="text-ink-red">{saveError}</p>}
    <div className="flex flex-wrap gap-2"><Button onClick={() => setRecoveryAttempt(value => value + 1)}>Reintentar recuperación</Button><Button variant="danger" onClick={() => void discard()}>Descartar borrador</Button></div>
    {originalDraft.current && <div className="flex flex-wrap gap-2"><Button onClick={() => { const draft = originalDraft.current; if (draft) downloadBlob(new Blob([JSON.stringify({ doc: draft.doc, savedAt: draft.savedAt, assets: draft.assets.map(asset => ({ key: asset.key, kind: asset.kind, type: asset.blob.type })) })], { type: "application/json" }), "historia-original.json"); }}>Descargar composición JSON</Button>{originalDraft.current.assets.map((asset, index) => <Button key={asset.key} onClick={() => downloadBlob(asset.blob, `historia-original-${asset.key}.${asset.blob.type.includes("mp4") ? "mp4" : asset.blob.type.includes("webm") ? "webm" : asset.blob.type.includes("png") ? "png" : asset.blob.type.includes("jpeg") ? "jpg" : "bin"}`)}>Descargar original {index + 1} ({asset.kind === "video" ? "vídeo" : "imagen"})</Button>)}</div>}
  </div>;

  return (
    <div className="flex flex-col items-center"
      onDragOver={(e) => { if (Array.from(e.dataTransfer.types).includes("Files")) { e.preventDefault(); setDropOver(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDropOver(false); }}
      onDrop={(e) => {
        e.preventDefault(); setDropOver(false);
        const f = Array.from(e.dataTransfer.files)[0];
        if (!f) return;
        if (phase === "edit" && docRef.current.bg.kind === "media" && f.type.startsWith("image/") && e.altKey) { photoShape.current = "rounded"; void addPhotoFile(f); }
        else void setBackgroundFile(f);
      }}>
      {saveError && <div role="alert" className="mb-4 w-full rounded-card bg-surface-panel p-panel"><p className="mb-3 text-ink-red">{saveError}</p><Button onClick={persistDraft}>Reintentar guardado</Button></div>}
      <input ref={bgInput} type="file" accept={MEDIA_TYPES} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void setBackgroundFile(f); }} />
      <input ref={photoInput} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void addPhotoFile(f); }} />

      <div className="w-full max-w-[440px] sm:max-w-[max(300px,min(440px,calc((100dvh-260px)*9/16)))]">
        <div className="dark overflow-hidden rounded-[30px] bg-black p-1.5 pb-0 shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
          <div ref={stage} className={cx("relative aspect-[9/16] w-full select-none overflow-hidden rounded-[22px] bg-[#121212] text-white", dropOver && "ring-2 ring-[#3897F0]")}>
            <canvas ref={canvas} className={cx("absolute inset-0 h-full w-full", phase !== "edit" && "opacity-0")} />

            {phase === "loading" && <div className="absolute inset-0 grid place-items-center"><span className="h-7 w-7 animate-spin rounded-full border-2 border-white/25 border-t-white" /></div>}

            {phase === "start" && (
              <div className="absolute inset-0 flex flex-col">
                <div className="flex items-center justify-center px-4 pb-4 pt-5">
                  <span className="text-[17px] font-semibold">Añadir a la historia</span>
                </div>
                <div className="grid grid-cols-2 gap-[3px] px-[3px]">
                  <button type="button" onClick={() => { setDoc(emptyStory()); past.current = []; setPhase("edit"); openNewText(); }}
                    className="relative flex aspect-[3/4] flex-col items-center justify-center gap-2 overflow-hidden rounded-[4px]"
                    style={{ background: `linear-gradient(160deg, ${GRADIENTS[0].join(",")})` }}>
                    <span className="text-[34px] font-semibold leading-none">Aa</span>
                    <span className="text-[14px] font-semibold">Crear</span>
                  </button>
                  <button type="button" onClick={() => bgInput.current?.click()}
                    className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-[4px] bg-[#262626] transition-colors hover:bg-[#2f2f2f]">
                    <GlyphPhoto size={34} />
                    <span className="text-[14px] font-semibold">Foto o vídeo</span>
                  </button>
                </div>
                <p className="mt-auto px-6 pb-6 text-center text-[13px] leading-snug text-white/55">
                  Arrastra aquí una foto o un vídeo, o pégala con ⌘V.
                </p>
              </div>
            )}

            {phase === "edit" && (
              <>
                <div className={cx("absolute inset-0 z-10 touch-none", mode === "main" && hover && "cursor-grab", dragging && "cursor-grabbing")}
                  onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                  onPointerLeave={() => !pts.current.size && setHover(null)} />

                {guides.v && <span className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-px -translate-x-1/2 bg-[#47C7FF]" />}
                {guides.h && <span className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-px -translate-y-1/2 bg-[#47C7FF]" />}

                {box && finePointer && (
                  <div className="pointer-events-none absolute z-20" style={{ left: box.cx, top: box.cy, width: box.w, height: box.h, transform: `translate(-50%,-50%) rotate(${box.rot}rad)` }}>
                    <span className="absolute -inset-1.5 rounded-[10px] border border-dashed border-white/60" />
                    <span className="pointer-events-auto absolute -bottom-3 -right-3 h-[18px] w-[18px] cursor-nwse-resize rounded-full border-2 border-white bg-[#3897F0] shadow"
                      title="Arrastra para cambiar el tamaño y girar"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {   }
                        const r = stage.current!.getBoundingClientRect();
                        const cx = r.left + box.cx, cy = r.top + box.cy;
                        const el = docRef.current.elements.find((x) => x.id === hover);
                        if (!el) return;
                        handleDrag.current = { id: el.id, cx, cy, d0: Math.hypot(e.clientX - cx, e.clientY - cy), a0: Math.atan2(e.clientY - cy, e.clientX - cx), base: { x: el.x, y: el.y, scale: el.scale, rotation: el.rotation }, before: docRef.current };
                      }}
                      onPointerMove={(e) => {
                        const h = handleDrag.current;
                        if (!h) return;
                        const d = Math.hypot(e.clientX - h.cx, e.clientY - h.cy), a = Math.atan2(e.clientY - h.cy, e.clientX - h.cx);
                        let rot = h.base.rotation + a - h.a0;
                        const n = Math.atan2(Math.sin(rot), Math.cos(rot));
                        if (Math.abs(n) < 0.05) rot -= n;
                        setDoc(withTransform(docRef.current, { kind: "el", id: h.id }, { ...h.base, scale: Math.max(0.12, h.base.scale * (d / (h.d0 || 1))), rotation: rot }));
                      }}
                      onPointerUp={() => { const h = handleDrag.current; handleDrag.current = null; if (h) commit(docRef.current, h.before); }} />
                  </div>
                )}

                {mode === "main" && (
                  <div className={cx("pointer-events-none absolute inset-0 z-20 transition-opacity duration-150", chromeHidden && "opacity-0")}>
                    <button type="button" onClick={discard} aria-label="Descartar" title="Descartar"
                      className="pointer-events-auto absolute left-2 top-2.5 grid h-11 w-11 place-items-center rounded-full text-white">
                      <GlyphX size={28} />
                    </button>
                    <div className="group pointer-events-auto absolute right-1.5 top-2.5 flex flex-col items-end">
                      {railItems.filter((r) => r.show !== false).map((r) => (
                        <button key={r.key} type="button" onClick={r.onClick} aria-label={r.label}
                          className="flex h-12 items-center gap-2.5 rounded-full pl-2 text-white active:opacity-60">
                          <span className={cx("text-[14px] font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] transition-opacity", railOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>{r.label}</span>
                          <span className="grid h-11 w-11 place-items-center">{r.icon}</span>
                        </button>
                      ))}
                      <button type="button" onClick={() => setRailOpen((v) => !v)} aria-label={railOpen ? "Ocultar nombres" : "Ver nombres"}
                        className={cx("grid h-10 w-11 place-items-center text-white transition-transform", railOpen && "rotate-180")}>
                        <GlyphChevronDown size={22} />
                      </button>
                    </div>
                  </div>
                )}

                {dragging === "el" && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-10 z-20 flex justify-center">
                    <span className={cx("grid place-items-center rounded-full border-2 border-white text-white transition-all duration-150",
                      overTrash ? "h-[68px] w-[68px] bg-[#ED4956] border-[#ED4956]" : "h-[52px] w-[52px] bg-black/30")}>
                      <GlyphTrash size={overTrash ? 30 : 24} />
                    </span>
                  </div>
                )}

                {mode === "text" && textDraft && (
                  <TextEditor draft={textDraft.el} onChange={(el) => setTextDraft({ ...textDraft, el })} onDone={finishText} stageW={stageW} sampleColor={sampleColor} />
                )}
                {mode === "draw" && (
                  <DrawMode strokes={doc.strokes} toStory={toStory} settings={drawSettings} onSettings={setDrawSettings} sampleColor={sampleColor}
                    onLive={(strokes) => setDoc({ ...docRef.current, strokes })}
                    onCommit={(strokes, before) => commit({ ...docRef.current, strokes }, { ...docRef.current, strokes: before })}
                    onDone={() => setMode("main")} />
                )}
                {mode === "stickers" && (
                  <StickerTray onClose={() => setMode("main")} onSticker={addSticker} onEmoji={addEmoji} lang={lang} onLang={setLang}
                    onPhoto={(shape) => { photoShape.current = shape; photoInput.current?.click(); }} />
                )}
                {mode === "sticker" && stickerDraft && (
                  <StickerEditor draft={stickerDraft.el} assets={assets} stageW={stageW}
                    onChange={(el) => setStickerDraft({ ...stickerDraft, el })} onDone={() => finishSticker(true)} onCancel={() => finishSticker(false)} />
                )}
              </>
            )}

            {busy && (
              <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/70 backdrop-blur-sm">
                <span className="relative grid h-16 w-16 place-items-center">
                  <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
                    <circle cx="18" cy="18" r="16" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2.5" />
                    {busy.p !== null
                      ? <circle cx="18" cy="18" r="16" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${busy.p * 100.5} 100.5`} />
                      : <circle cx="18" cy="18" r="16" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="25 100.5" className="origin-center animate-spin" />}
                  </svg>
                  {busy.p !== null && <span className="font-mono text-[12px] tabular-nums">{Math.round(busy.p * 100)}%</span>}
                </span>
                <span className="text-[14px] font-semibold">{busy.label}…</span>
              </div>
            )}

            {toast && (
              <div className="pointer-events-none absolute inset-x-0 top-16 z-50 flex justify-center px-6">
                <span className="rounded-xl bg-black/80 px-4 py-2.5 text-center text-[13px] font-medium leading-snug text-white shadow-lg backdrop-blur">{toast}</span>
              </div>
            )}
          </div>

          <div className="flex h-[68px] items-center gap-2 px-2.5 text-white">
            <button type="button" disabled={phase !== "edit" || !!busy} onClick={publish}
              className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#262626] pl-1.5 pr-3 text-[14px] font-semibold transition-colors hover:bg-[#303030] disabled:opacity-40">
              <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-gradient-to-tr from-[#FEDA75] via-[#D62976] to-[#4F5BD5] p-[2px]">
                {ig?.avatarUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={ig.avatarUrl} alt="" className="h-full w-full rounded-full border-2 border-[#262626] object-cover" />
                  : <span className="block h-full w-full rounded-full border-2 border-[#262626] bg-[#555]" />}
              </span>
              <span className="truncate">Guardar borrador</span>
            </button>
            <button type="button" disabled={phase !== "edit" || !!busy} onClick={download}
              className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-[#262626] px-3.5 text-[14px] font-semibold transition-colors hover:bg-[#303030] disabled:opacity-40">
              <GlyphDownload size={20} className="drop-shadow-none" /><span className="max-[359px]:hidden">Descargar</span>
            </button>
            <button type="button" disabled={phase !== "edit" || !!busy} onClick={publish} aria-label="Guardar como borrador local" title="Guardar como borrador local"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition-transform active:scale-90 disabled:opacity-40">
              <GlyphSend size={22} className="drop-shadow-none" />
            </button>
          </div>
        </div>
        {finePointer && phase === "edit" && (
          <p className="mt-3 text-center text-meta text-text-light">
            Toca para escribir · arrastra para mover · rueda o esquina azul para tamaño y giro (⇧ + rueda gira) · suelta en la papelera o Supr para borrar · ⌘Z deshace
          </p>
        )}
      </div>

      {composer && <PostComposer mediaIds={composer.media} onClose={() => setComposer(null)} onSaved={() => flash("Borrador guardado en Publicaciones")} />}
    </div>
  );
}
