"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, IconButton, TerminalLoader, cx } from "@/components/bc";

import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from "pdfjs-dist";
import { loadPdfEngine, pdfOptions } from "@/lib/documents/pdf";
import { savePdfAnnotations } from "@/lib/documents/store";
import type { Annotations, Stroke } from "@/lib/documents/types";
import "./pdf-annotator.css";

type Tool = "hand" | "text" | "hl" | "underline" | "pen" | "eraser";
type DrawTool = Exclude<Tool, "hand" | "text">;
type UnderlineStyle = "straight" | "wavy";

type TextLine = { baseline: number; top: number; x0: number; x1: number };

export type DocItem = { id: string; title: string; fileUrl: string; annotations?: Annotations };

const PEN_COLORS = ["#111317", "#FF4433", "#2F6BFF", "#FF6A1A"];
const NO_SELECT: React.CSSProperties = { userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", WebkitTapHighlightColor: "transparent" };
const TAP_SLOP = 14;
const TAP_MAX_MS = 320;
const DOUBLE_TAP_MS = 420;
const PEN_COLOR_NAMES: Record<string, string> = { "#111317": "Negro", "#FF4433": "Rojo", "#2F6BFF": "Azul", "#FF6A1A": "Naranja" };
const HL_COLOR = "#FFE135";
const HL_SIZE = 0.022;
const PEN_SIZE = 0.0045;
const UL_SIZE = 0.0048;
const ERASER_R = 0.022;
const MAX_W = 900;
const MIN_SCALE = 0.5;
const MAX_SCALE = 4;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function clone(a: Annotations): Annotations {
  const out: Annotations = {};
  for (const k of Object.keys(a || {})) {
    out[k] = (a[k] || []).map((s) =>
      s.tool === "underline" ? { ...s } : { ...s, pts: s.pts.map((p) => [p[0], p[1]] as [number, number] ) }
    );
  }
  return out;
}

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, W: number, H: number) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (s.tool === "underline") {
    const y = s.y * H;
    const xa = s.x0 * W;
    const xb = s.x1 * W;
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1.5, s.size * W);
    ctx.beginPath();
    if (s.style === "wavy") {
      const amp = Math.max(1.4, ctx.lineWidth * 0.9);
      const len = Math.max(5.5, amp * 2.2);
      ctx.moveTo(xa, y);
      let x = xa;
      let dir = 1;
      while (x < xb) {
        const nx = Math.min(x + len, xb);
        ctx.quadraticCurveTo((x + nx) / 2, y + dir * amp, nx, y);
        x = nx;
        dir = -dir;
      }
    } else {
      ctx.moveTo(xa, y);
      ctx.lineTo(xb, y);
    }
    ctx.stroke();
    return;
  }
  ctx.strokeStyle = s.tool === "hl" ? HL_COLOR : s.color;
  ctx.globalAlpha = s.tool === "hl" ? 0.4 : 1;
  ctx.lineWidth = Math.max(1, s.size * W);
  ctx.beginPath();
  s.pts.forEach((p, i) => (i ? ctx.lineTo(p[0] * W, p[1] * H) : ctx.moveTo(p[0] * W, p[1] * H)));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function Svg({ children, size = 16 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
const IconClose = () => <Svg><path d="M18 6 6 18M6 6l12 12" /></Svg>;
const IconHand = () => <Svg><path d="M18 11V6a2 2 0 0 0-4 0" /><path d="M14 10V4a2 2 0 0 0-4 0v2" /><path d="M10 10.5V6a2 2 0 0 0-4 0v8" /><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" /></Svg>;
const IconHighlighter = () => <Svg><path d="m9 11-6 6v3h9l3-3" /><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" /></Svg>;
const IconUnderline = () => <Svg><path d="M6 4v6a6 6 0 0 0 12 0V4" /><path d="M4 20h16" /></Svg>;
const IconPen = () => <Svg><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></Svg>;
const IconEraser = () => <Svg><path d="m7 21-4.3-4.3a1.7 1.7 0 0 1 0-2.4l9.6-9.6a1.7 1.7 0 0 1 2.4 0l5.6 5.6a1.7 1.7 0 0 1 0 2.4L13 21" /><path d="M22 21H7" /><path d="m5 11 9 9" /></Svg>;
const IconUndo = () => <Svg><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5A5.5 5.5 0 0 1 20 14.5 5.5 5.5 0 0 1 14.5 20H11" /></Svg>;
const IconTextCursor = () => <Svg><path d="M17 22h-1a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4h1" /><path d="M7 22h1a4 4 0 0 0 4-4v-1" /><path d="M7 2h1a4 4 0 0 1 4 4v1" /></Svg>;
const IconRedo = () => <Svg><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5 5.5 5.5 0 0 0 9.5 20H13" /></Svg>;
const IconDownload = () => <Svg><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></Svg>;
const IconMinus = () => <Svg><path d="M5 12h14" /></Svg>;
const IconPlus = () => <Svg><path d="M12 5v14M5 12h14" /></Svg>;
const IconStyleStraight = () => <Svg size={16}><path d="M4 12h16" /></Svg>;
const IconStyleWavy = () => <Svg size={16}><path d="M3 13c2-3.5 4-3.5 6 0s4 3.5 6 0 4-3.5 6 0" /></Svg>;

export function PdfAnnotator({ doc, onClose, onSaved }: { doc: DocItem; onClose: () => void; onSaved: (a: Annotations) => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const pdfCanvas = useRef<Map<number, HTMLCanvasElement | null>>(new Map());
  const annoCanvas = useRef<Map<number, HTMLCanvasElement | null>>(new Map());
  const textLayerEl = useRef<Map<number, HTMLDivElement | null>>(new Map());
  const annos = useRef<Annotations>(clone(doc.annotations || {}));
  const drawing = useRef<{ num: number; stroke: Stroke } | null>(null);
  const undoStack = useRef<Annotations[]>([]);
  const redoStack = useRef<Annotations[]>([]);
  const tapSession = useRef<null | { start: number; max: number; moved: boolean; origins: Map<number, { x: number; y: number }> }>(null);
  const lastTap = useRef<null | { fingers: number; at: number }>(null);
  const strokeSnapshot = useRef<Annotations | null>(null);
  const eraseChanged = useRef(false);
  const textLines = useRef<Map<number, TextLine[]>>(new Map());

  const pointers = useRef<Map<number, { x: number; y: number; type: string }>>(new Map());
  const drawPtr = useRef<{ id: number; num: number; mode: DrawTool } | null>(null);
  const panPtr = useRef<{ id: number; x: number; y: number } | null>(null);
  const ulAnchor = useRef(0);
  const ulLine = useRef<TextLine | null>(null);
  const lastDrawTool = useRef<DrawTool>("hl");

  const scaleRef = useRef(1);
  const gesture = useRef<null | { lastX: number; lastY: number }>(null);
  const velRef = useRef({ x: 0, y: 0, t: 0 });
  const inertiaRaf = useRef(0);
  const pendingFocal = useRef<null | { fracX: number; fracY: number; screenX: number; screenY: number }>(null);
  const scrollRaf = useRef(0);

  const [dims, setDims] = useState<{ num: number; baseW: number; baseH: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>("hand");
  const [penColor, setPenColor] = useState(PEN_COLORS[0]);
  const [ulStyle, setUlStyle] = useState<UnderlineStyle>("straight");
  const [dirty, setDirty] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [busy, setBusy] = useState<"" | "save" | "download">("");
  const [zoom, setZoom] = useState(1);
  const [resizeTick, setResizeTick] = useState(0);
  const [curPage, setCurPage] = useState(1);

  const saveInFlight = useRef(false);
  const revisionRef = useRef(0);

  const selectTool = useCallback((t: Tool) => {
    setTool(t);
    if (t !== "hand" && t !== "text") lastDrawTool.current = t;
  }, []);

  const selecting = tool === "text";

  useEffect(() => {
    if (selecting) return;
    window.getSelection()?.removeAllRanges();
    const block = (e: Event) => e.preventDefault();
    document.addEventListener("selectstart", block);
    return () => document.removeEventListener("selectstart", block);
  }, [selecting]);

  useEffect(() => {
    if (!selecting || dims.length === 0 || !pdfRef.current) return;
    let cancelled = false;
    (async () => {
      const { TextLayer } = await import("pdfjs-dist");
      const pdf = pdfRef.current!;
      for (const dim of dims) {
        if (cancelled) return;
        const el = textLayerEl.current.get(dim.num);
        const pc = pdfCanvas.current.get(dim.num);
        if (!el || !pc) continue;
        el.style.setProperty("--total-scale-factor", String((parseFloat(pc.style.width) || dim.baseW) / dim.baseW));
        if (el.dataset.ready) continue;
        const page = await pdf.getPage(dim.num);
        const content = await page.getTextContent();
        if (cancelled) return;
        el.replaceChildren();
        try {
          await new TextLayer({ textContentSource: content, container: el, viewport: page.getViewport({ scale: 1 }) }).render();
          el.dataset.ready = "1";
        } catch {
          if (!cancelled) setError("No se pudo preparar el texto para seleccionar en esta página.");
        }
      }
    })();
    return () => { cancelled = true; };
  }, [selecting, dims, zoom, resizeTick]);

  useEffect(() => {
    let cancelled = false;
    let task: PDFDocumentLoadingTask | undefined;
    (async () => {
      try {
        const pdfjs = await loadPdfEngine();
        if (cancelled) return;
        task = pdfjs.getDocument({ url: doc.fileUrl, ...pdfOptions });
        const pdf = await task.promise;
        if (cancelled) return;
        pdfRef.current = pdf;
        const d: { num: number; baseW: number; baseH: number }[] = [];
        for (let n = 1; n <= pdf.numPages; n++) {
          if (cancelled) return;
          const page = await pdf.getPage(n);
          const vp = page.getViewport({ scale: 1 });
          d.push({ num: n, baseW: vp.width, baseH: vp.height });
        }
        if (cancelled) return;
        setDims(d);
        setLoading(false);
      } catch (e) {
        if (!cancelled) { setError(e instanceof Error ? e.message : "No se pudo cargar el PDF"); setLoading(false); }
      }
    })();
    return () => { cancelled = true; pdfRef.current = null; void task?.destroy(); };
  }, [doc.fileUrl]);

  useEffect(() => {
    if (dims.length === 0 || !pdfRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        const pdf = pdfRef.current!;
        const map = new Map<number, TextLine[]>();
        for (const dim of dims) {
          if (cancelled) return;
          const page = await pdf.getPage(dim.num);
          const content = await page.getTextContent();
          const vp = page.getViewport({ scale: 1 });
          type Raw = { x0: number; x1: number; base: number; h: number };
          const items: Raw[] = [];
          for (const it of content.items) {
            if (!("str" in it) || !it.transform || typeof it.str !== "string" || !it.str.trim()) continue;
            const t = pdfjs.Util.transform(vp.transform, it.transform);
            const h = Math.hypot(t[2], t[3]) || Math.abs(t[3]) || 1;
            const w = (it.width || 0) * (vp.scale || 1);
            if (w <= 0) continue;
            items.push({ x0: t[4], x1: t[4] + w, base: t[5], h });
          }
          const lines: { baseAbs: number; x0: number; x1: number; h: number; n: number }[] = [];
          items.sort((a, b) => (a.base === b.base ? a.x0 - b.x0 : a.base - b.base));
          for (const it of items) {
            const tol = Math.max(2, it.h * 0.55);
            const ln = lines.find((l) => Math.abs(l.baseAbs - it.base) <= tol);
            if (!ln) lines.push({ baseAbs: it.base, x0: it.x0, x1: it.x1, h: it.h, n: 1 });
            else {
              ln.x0 = Math.min(ln.x0, it.x0);
              ln.x1 = Math.max(ln.x1, it.x1);
              ln.h = Math.max(ln.h, it.h);
              ln.baseAbs = (ln.baseAbs * ln.n + it.base) / (ln.n + 1);
              ln.n += 1;
            }
          }
          map.set(dim.num, lines.map((l) => ({
            baseline: l.baseAbs / vp.height,
            top: (l.baseAbs - l.h) / vp.height,
            x0: l.x0 / vp.width,
            x1: l.x1 / vp.width,
          })));
        }
        if (!cancelled) textLines.current = map;
      } catch (error) {
        if (!cancelled) setError(error instanceof Error ? error.message : "No se pudo ajustar el subrayado al texto del PDF.");
      }
    })();
    return () => { cancelled = true; };
  }, [dims]);

  const paint = useCallback((num: number) => {
    const c = annoCanvas.current.get(num);
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    const list = [...(annos.current[String(num)] || [])];
    if (drawing.current && drawing.current.num === num) list.push(drawing.current.stroke);
    for (const s of list) {
      if (s.tool !== "underline" && s.pts.length === 0) continue;
      drawStroke(ctx, s, c.width, c.height);
    }
  }, []);

  const repaintAll = useCallback(() => { for (const d of dims) paint(d.num); }, [dims, paint]);

  const pushUndoSnapshot = useCallback(() => {
    if (!strokeSnapshot.current) return;
    undoStack.current.push(strokeSnapshot.current);
    if (undoStack.current.length > 60) undoStack.current.shift();
    strokeSnapshot.current = null;
    redoStack.current = [];
    setCanUndo(true);
    setCanRedo(false);
  }, []);

  const save = useCallback(async () => {
    if (saveInFlight.current || dims.length === 0) return false;
    saveInFlight.current = true;
    setBusy("save");
    try {
      let savedRevision: number;
      do {
        savedRevision = revisionRef.current;
        const snapshot = clone(annos.current);
        await savePdfAnnotations(doc.id, snapshot);
        onSaved(snapshot);
      } while (revisionRef.current !== savedRevision);
      setError(null);
      setDirty(false);
      return true;
    } catch (err) {
      setError(err instanceof Error ? `No se pudo guardar: ${err.message}` : "No se pudo guardar las anotaciones.");
      return false;
    } finally {
      saveInFlight.current = false;
      setBusy("");
    }
  }, [dims.length, doc.id, onSaved]);

  const markDirty = useCallback(() => {
    revisionRef.current += 1;
    setDirty(true);
    void save();
  }, [save]);

  const undo = useCallback(() => {
    if (undoStack.current.length === 0) return;
    redoStack.current.push(clone(annos.current));
    annos.current = undoStack.current.pop() as Annotations;
    drawing.current = null;
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(true);
    markDirty();
    repaintAll();
  }, [markDirty, repaintAll]);

  const redo = useCallback(() => {
    if (redoStack.current.length === 0) return;
    undoStack.current.push(clone(annos.current));
    annos.current = redoStack.current.pop() as Annotations;
    drawing.current = null;
    setCanUndo(true);
    setCanRedo(redoStack.current.length > 0);
    markDirty();
    repaintAll();
  }, [markDirty, repaintAll]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || (e.key !== "z" && e.key !== "Z")) return;
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  useEffect(() => {
    if (dims.length === 0 || !pdfRef.current) return;
    let cancelled = false;
    const renderTasks: RenderTask[] = [];
    const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
    const container = containerRef.current;
    const containerStyle = container ? getComputedStyle(container) : null;
    const avail = container && containerStyle ? container.clientWidth - parseFloat(containerStyle.paddingLeft) - parseFloat(containerStyle.paddingRight) - 2 : MAX_W;
    const baseFit = Math.max(240, Math.min(avail, MAX_W));
    const cssW = baseFit * scaleRef.current;

    for (const dim of dims) {
      const pc = pdfCanvas.current.get(dim.num);
      const ac = annoCanvas.current.get(dim.num);
      if (!pc || !ac) continue;
      const cssH = cssW * (dim.baseH / dim.baseW);
      const pxW = Math.round(cssW * dpr);
      const pxH = Math.round(cssH * dpr);
      for (const cv of [pc, ac]) {
        cv.width = pxW; cv.height = pxH;
        cv.style.width = `${cssW}px`; cv.style.height = `${cssH}px`;
      }
      paint(dim.num);
    }

    (async () => {
      const pdf = pdfRef.current!;
      for (const dim of dims) {
        if (cancelled) return;
        const pc = pdfCanvas.current.get(dim.num);
        if (!pc) continue;
        const page = await pdf.getPage(dim.num);
        const vp = page.getViewport({ scale: (cssW / dim.baseW) * dpr });
        const ctx = pc.getContext("2d");
        if (ctx) { try { const task = page.render({ canvas: pc, canvasContext: ctx, viewport: vp }); renderTasks.push(task); await task.promise; } catch (error) { if (!cancelled) setError(error instanceof Error ? error.message : "No se pudo dibujar la página."); } }
      }
    })();
    return () => { cancelled = true; for (const task of renderTasks) task.cancel(); };
  }, [dims, paint, zoom, resizeTick]);

  useEffect(() => {
    const pf = pendingFocal.current;
    if (!pf) return;
    pendingFocal.current = null;
    requestAnimationFrame(() => {
      const container = containerRef.current;
      const el = pagesRef.current;
      if (!container || !el) return;
      const cr = container.getBoundingClientRect();
      const nx = pf.fracX * el.offsetWidth + el.offsetLeft;
      const ny = pf.fracY * el.offsetHeight + el.offsetTop;
      container.scrollLeft = nx - (pf.screenX - cr.left);
      container.scrollTop = ny - (pf.screenY - cr.top);
    });
  }, [zoom]);

  useEffect(() => {
    let t = 0;
    const onResize = () => { window.clearTimeout(t); t = window.setTimeout(() => setResizeTick((x) => x + 1), 150); };
    window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("resize", onResize); window.clearTimeout(t); };
  }, []);

  const onContainerScroll = useCallback(() => {
    if (scrollRaf.current) return;
    scrollRaf.current = requestAnimationFrame(() => {
      scrollRaf.current = 0;
      const container = containerRef.current;
      if (!container) return;
      const mid = container.getBoundingClientRect().top + container.clientHeight * 0.35;
      let best = 1; let bestD = Infinity;
      for (const [num, cv] of Array.from(annoCanvas.current.entries())) {
        if (!cv) continue;
        const r = cv.getBoundingClientRect();
        const d = Math.abs((r.top + r.bottom) / 2 - mid);
        if (d < bestD) { bestD = d; best = num; }
      }
      setCurPage(best);
    });
  }, []);

  const pageAtClient = (x: number, y: number): { num: number; canvas: HTMLCanvasElement } | null => {
    for (const [num, cv] of Array.from(annoCanvas.current.entries())) {
      if (!cv) continue;
      const r = cv.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return { num, canvas: cv };
    }
    return null;
  };
  const normTo = (x: number, y: number, cv: HTMLCanvasElement): [number, number] => {
    const r = cv.getBoundingClientRect();
    return [clamp01((x - r.left) / r.width), clamp01((y - r.top) / r.height)];
  };
  const findLine = (num: number, p: [number, number]): TextLine | null => {
    const lines = textLines.current.get(num);
    if (!lines || lines.length === 0) return null;
    let best: TextLine | null = null;
    let bestD = Infinity;
    for (const l of lines) {
      const band = Math.max(0.006, l.baseline - l.top);
      if (p[1] >= l.top - band * 0.4 && p[1] <= l.baseline + band * 0.6 && p[0] >= l.x0 - 0.03 && p[0] <= l.x1 + 0.03) {
        const d = Math.abs(p[1] - l.baseline);
        if (d < bestD) { bestD = d; best = l; }
      }
    }
    if (best) return best;
    for (const l of lines) { const d = Math.abs(p[1] - l.baseline); if (d < bestD) { bestD = d; best = l; } }
    return bestD < 0.035 ? best : null;
  };

  const eraseAt = (num: number, p: [number, number]) => {
    const key = String(num);
    const list = annos.current[key] || [];
    const kept = list.filter((s) => {
      if (s.tool === "underline") return !(Math.abs(p[1] - s.y) < ERASER_R && p[0] > s.x0 - ERASER_R && p[0] < s.x1 + ERASER_R);
      return !s.pts.some((pt) => Math.hypot(pt[0] - p[0], pt[1] - p[1]) < ERASER_R);
    });
    if (kept.length !== list.length) { annos.current[key] = kept; eraseChanged.current = true; markDirty(); paint(num); }
  };

  const startDraw = (id: number, num: number, canvas: HTMLCanvasElement, clientX: number, clientY: number) => {
    const mode: DrawTool = tool === "hand" || tool === "text" ? lastDrawTool.current : tool;
    drawPtr.current = { id, num, mode };
    strokeSnapshot.current = clone(annos.current);
    eraseChanged.current = false;
    const p = normTo(clientX, clientY, canvas);
    if (mode === "eraser") { eraseAt(num, p); return; }
    if (mode === "underline") {
      const line = findLine(num, p);
      ulLine.current = line;
      const gap = line ? Math.max(0.004, (line.baseline - line.top) * 0.16) : 0;
      const y = line ? clamp01(line.baseline + gap) : p[1];
      const x = line ? Math.max(line.x0, Math.min(line.x1, p[0])) : p[0];
      ulAnchor.current = x;
      drawing.current = { num, stroke: { tool: "underline", color: penColor, size: UL_SIZE, style: ulStyle, y, x0: x, x1: x } };
      paint(num);
      return;
    }
    drawing.current = { num, stroke: { tool: mode, color: penColor, size: mode === "hl" ? HL_SIZE : PEN_SIZE, pts: [p] } };
    paint(num);
  };

  const moveDraw = (clientX: number, clientY: number) => {
    const dr = drawPtr.current;
    if (!dr) return;
    const cv = annoCanvas.current.get(dr.num);
    if (!cv) return;
    const p = normTo(clientX, clientY, cv);
    if (dr.mode === "eraser") { eraseAt(dr.num, p); return; }
    if (!drawing.current) return;
    const st = drawing.current.stroke;
    if (st.tool === "underline") {
      let x = p[0];
      if (ulLine.current) x = Math.max(ulLine.current.x0, Math.min(ulLine.current.x1, x));
      st.x0 = Math.min(ulAnchor.current, x);
      st.x1 = Math.max(ulAnchor.current, x);
    } else {
      st.pts.push(p);
    }
    paint(dr.num);
  };

  const commitDraw = () => {
    const dr = drawPtr.current;
    drawPtr.current = null;
    if (!dr) return;
    if (dr.mode === "eraser") {
      if (eraseChanged.current) pushUndoSnapshot();
      strokeSnapshot.current = null;
      eraseChanged.current = false;
      return;
    }
    if (drawing.current) {
      const st = drawing.current.stroke;
      const empty = st.tool === "underline" ? st.x1 - st.x0 < 0.004 : st.pts.length < 1;
      const num = drawing.current.num;
      if (!empty) {
        annos.current[String(num)] = [...(annos.current[String(num)] || []), st];
        pushUndoSnapshot();
        markDirty();
      }
      drawing.current = null;
      paint(num);
    }
    strokeSnapshot.current = null;
  };

  const cancelActiveStroke = () => {
    if (drawPtr.current) {
      if (drawPtr.current.mode === "eraser" && strokeSnapshot.current) annos.current = strokeSnapshot.current;
      drawPtr.current = null;
    }
    drawing.current = null;
    strokeSnapshot.current = null;
    eraseChanged.current = false;
    repaintAll();
  };

  const touchCount = () => { let n = 0; Array.from(pointers.current.values()).forEach((p) => { if (p.type === "touch") n++; }); return n; };

  const cancelInertia = () => { if (inertiaRaf.current) { cancelAnimationFrame(inertiaRaf.current); inertiaRaf.current = 0; } };

  const applyPanDelta = (fingerDX: number, fingerDY: number) => {
    const container = containerRef.current;
    if (!container) return;
    const sdx = -fingerDX;
    const sdy = -fingerDY;
    container.scrollLeft += sdx;
    container.scrollTop += sdy;
    const now = performance.now();
    const dt = now - velRef.current.t;
    if (dt > 0) {
      velRef.current.x = velRef.current.x * 0.2 + (sdx / dt) * 0.8;
      velRef.current.y = velRef.current.y * 0.2 + (sdy / dt) * 0.8;
      velRef.current.t = now;
    }
  };

  const beginPanTracking = () => { velRef.current = { x: 0, y: 0, t: performance.now() }; };

  const startInertia = () => {
    cancelInertia();
    const cap = 2;
    let vx = Math.max(-cap, Math.min(cap, velRef.current.x));
    let vy = Math.max(-cap, Math.min(cap, velRef.current.y));
    if (Math.hypot(vx, vy) < 0.06) return;
    let last = performance.now();
    const stepFn = () => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      const container = containerRef.current;
      if (!container) { inertiaRaf.current = 0; return; }
      container.scrollLeft += vx * dt;
      container.scrollTop += vy * dt;
      const decay = Math.pow(0.9, dt / 16);
      vx *= decay; vy *= decay;
      if (Math.abs(vx) < 0.04 && Math.abs(vy) < 0.04) { inertiaRaf.current = 0; return; }
      inertiaRaf.current = requestAnimationFrame(stepFn);
    };
    inertiaRaf.current = requestAnimationFrame(stepFn);
  };

  const startGesture = () => {
    const pts = Array.from(pointers.current.values()).filter((p) => p.type === "touch").slice(0, 2);
    if (pts.length < 2) return;
    const [a, b] = pts;
    gesture.current = { lastX: (a.x + b.x) / 2, lastY: (a.y + b.y) / 2 };
    beginPanTracking();
  };

  const updateGesture = () => {
    const g = gesture.current;
    if (!g) return;
    const pts = Array.from(pointers.current.values()).filter((p) => p.type === "touch").slice(0, 2);
    if (pts.length < 2) return;
    const [a, b] = pts;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    applyPanDelta(midX - g.lastX, midY - g.lastY);
    g.lastX = midX; g.lastY = midY;
  };

  const endGesture = () => { gesture.current = null; startInertia(); };

  useEffect(() => () => { if (inertiaRaf.current) cancelAnimationFrame(inertiaRaf.current); }, []);

  const capture = (id: number) => { pagesRef.current?.setPointerCapture(id); };

  const trackTapDown = (e: React.PointerEvent, tc: number) => {
    if (e.pointerType !== "touch") return;
    if (tc === 1 || !tapSession.current) tapSession.current = { start: performance.now(), max: 0, moved: false, origins: new Map() };
    const t = tapSession.current;
    t.origins.set(e.pointerId, { x: e.clientX, y: e.clientY });
    t.max = Math.max(t.max, tc);
  };

  const trackTapMove = (e: React.PointerEvent) => {
    const o = tapSession.current?.origins.get(e.pointerId);
    if (o && Math.hypot(e.clientX - o.x, e.clientY - o.y) > TAP_SLOP) tapSession.current!.moved = true;
  };

  const trackTapUp = (e: React.PointerEvent) => {
    const t = tapSession.current;
    if (e.pointerType !== "touch" || !t || touchCount() > 0) return;
    tapSession.current = null;
    const now = performance.now();
    if (t.moved || now - t.start > TAP_MAX_MS || (t.max !== 2 && t.max !== 3)) { lastTap.current = null; return; }
    const prev = lastTap.current;
    if (prev && prev.fingers === t.max && now - prev.at < DOUBLE_TAP_MS) {
      lastTap.current = null;
      if (t.max === 2) undo(); else redo();
      return;
    }
    lastTap.current = { fingers: t.max, at: now };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (selecting) return;
    cancelInertia();
    window.getSelection()?.removeAllRanges();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    const tc = touchCount();
    trackTapDown(e, tc);

    if (e.pointerType === "touch" && tc >= 2) {
      cancelActiveStroke();
      startGesture();
      return;
    }
    if (e.pointerType === "pen") {
      const hit = pageAtClient(e.clientX, e.clientY);
      if (!hit) return;
      e.preventDefault();
      capture(e.pointerId);
      startDraw(e.pointerId, hit.num, hit.canvas, e.clientX, e.clientY);
      return;
    }
    if (e.pointerType === "mouse") {
      if (tool === "hand") { panPtr.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; beginPanTracking(); capture(e.pointerId); return; }
      const hit = pageAtClient(e.clientX, e.clientY);
      if (!hit) return;
      e.preventDefault();
      capture(e.pointerId);
      startDraw(e.pointerId, hit.num, hit.canvas, e.clientX, e.clientY);
      return;
    }
    if (tool === "hand") {
      panPtr.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      beginPanTracking();
      capture(e.pointerId);
      return;
    }
    const hit = pageAtClient(e.clientX, e.clientY);
    if (!hit) return;
    e.preventDefault();
    capture(e.pointerId);
    startDraw(e.pointerId, hit.num, hit.canvas, e.clientX, e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const rec = pointers.current.get(e.pointerId);
    if (rec) { rec.x = e.clientX; rec.y = e.clientY; }
    trackTapMove(e);
    if (gesture.current) { updateGesture(); return; }
    if (panPtr.current && panPtr.current.id === e.pointerId) {
      applyPanDelta(e.clientX - panPtr.current.x, e.clientY - panPtr.current.y);
      panPtr.current.x = e.clientX; panPtr.current.y = e.clientY;
      return;
    }
    if (drawPtr.current && drawPtr.current.id === e.pointerId) moveDraw(e.clientX, e.clientY);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pagesRef.current?.hasPointerCapture(e.pointerId)) pagesRef.current.releasePointerCapture(e.pointerId);
    trackTapUp(e);
    if (gesture.current) { if (touchCount() < 2) endGesture(); return; }
    if (panPtr.current && panPtr.current.id === e.pointerId) { panPtr.current = null; startInertia(); return; }
    if (drawPtr.current && drawPtr.current.id === e.pointerId) commitDraw();
  };

  const download = async () => {
    setBusy("download");
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = pdfRef.current!;
      let out: import("jspdf").jsPDF | null = null;
      for (const dim of dims) {
        const page = await pdf.getPage(dim.num);
        const vp = page.getViewport({ scale: 2 });
        const cv = document.createElement("canvas");
        cv.width = vp.width; cv.height = vp.height;
        const ctx = cv.getContext("2d");
        if (!ctx) throw new Error("No se pudo preparar la página para descargar.");
        await page.render({ canvas: cv, canvasContext: ctx, viewport: vp }).promise;
        for (const s of annos.current[String(dim.num)] || []) drawStroke(ctx, s, cv.width, cv.height);
        ctx.globalAlpha = 1;
        const img = cv.toDataURL("image/jpeg", 0.85);
        const orient = dim.baseW > dim.baseH ? "landscape" : "portrait";
        if (!out) out = new jsPDF({ orientation: orient, unit: "pt", format: [dim.baseW, dim.baseH] });
        else out.addPage([dim.baseW, dim.baseH], orient);
        out.addImage(img, "JPEG", 0, 0, dim.baseW, dim.baseH);
      }
      out?.save(`${doc.title || "documento"}-anotado.pdf`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo generar el PDF");
    }
    setBusy("");
  };

  const applyZoom = (newScale: number, screenX: number, screenY: number) => {
    const el = pagesRef.current;
    const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, newScale));
    if (el) {
      const r = el.getBoundingClientRect();
      pendingFocal.current = { fracX: clamp01((screenX - r.left) / r.width), fracY: clamp01((screenY - r.top) / r.height), screenX, screenY };
    }
    scaleRef.current = clamped;
    setZoom(clamped);
  };
  const zoomBy = (mult: number) => {
    const cr = containerRef.current?.getBoundingClientRect();
    const cx = cr ? cr.left + cr.width / 2 : 0;
    const cy = cr ? cr.top + cr.height / 2 : 0;
    applyZoom(scaleRef.current * mult, cx, cy);
  };
  const fit = () => {
    const cr = containerRef.current?.getBoundingClientRect();
    applyZoom(1, cr ? cr.left + cr.width / 2 : 0, cr ? cr.top + cr.height / 2 : 0);
  };

  const requestClose = async () => {
    if (saveInFlight.current || busy === "download") return;
    if (dirty && !(await save())) return;
    onClose();
  };

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => { document.body.style.overflow = previousOverflow; previous?.focus(); };
  }, []);

  useEffect(() => {
    if (!dirty && busy !== "save") return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const visibility = () => { if (document.visibilityState === "hidden") void save(); };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("visibilitychange", visibility);
    return () => { window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("visibilitychange", visibility); };
  }, [dirty, busy, save]);

  const onDialogKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") { event.preventDefault(); void requestClose(); }
    if (event.key !== "Tab") return;
    const buttons = Array.from(dialogRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };

  const cursor = tool === "hand" ? "grab" : tool === "eraser" ? "cell" : "crosshair";

  const saveLabel = busy === "save" ? "Guardando…" : error && dirty ? "Reintentar" : dirty ? "Guardar" : "Guardado";
  const status = busy === "save" ? "Guardando…" : error ? "Error" : dirty ? "Sin guardar" : "Guardado";

  const overlay = (
    <div ref={dialogRef} onKeyDown={onDialogKey} role="dialog" aria-modal="true" aria-label={doc.title} className={cx("fixed inset-0 z-[60] flex flex-col bg-bg-secondary", !selecting && "select-none")} style={selecting ? undefined : NO_SELECT}>
      <div className="scrollbar-none flex flex-wrap items-center gap-1.5 border-b border-border bg-bg-primary px-2 py-1.5 sm:px-3">
        <IconButton label="Guardar y cerrar" disabled={busy !== ""} onClick={requestClose} className="touch-hit shrink-0">
          <IconClose />
        </IconButton>
        <div className="flex min-w-[3rem] flex-1 items-center gap-1.5" aria-live="polite">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: error ? "var(--sig-red)" : dirty || busy === "save" ? "var(--sig-yellow)" : "var(--sig-lime)" }}
            title={status}
          />
          <span className="sr-only">{status}</span>
          <p className="truncate text-control font-semibold text-text-main" title={doc.title}>{doc.title}</p>
        </div>

        <ToolGroup>
          <ToolBtn active={tool === "hand"} onClick={() => selectTool("hand")} label="Mano · deslizar"><IconHand /></ToolBtn>
          <ToolBtn active={tool === "text"} onClick={() => selectTool("text")} label="Seleccionar texto para copiar"><IconTextCursor /></ToolBtn>
          <ToolBtn active={tool === "hl"} onClick={() => selectTool("hl")} label="Subrayador"><IconHighlighter /></ToolBtn>
          <ToolBtn active={tool === "underline"} onClick={() => selectTool("underline")} label="Subrayado bajo el texto"><IconUnderline /></ToolBtn>
          {tool === "underline" && (
            <>
              <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
              <ToolBtn active={ulStyle === "straight"} onClick={() => setUlStyle("straight")} label="Recto"><IconStyleStraight /></ToolBtn>
              <ToolBtn active={ulStyle === "wavy"} onClick={() => setUlStyle("wavy")} label="Zigzag redondeado"><IconStyleWavy /></ToolBtn>
              <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
            </>
          )}
          <ToolBtn active={tool === "pen"} onClick={() => selectTool("pen")} label="Boli"><IconPen /></ToolBtn>
          <ToolBtn active={tool === "eraser"} onClick={() => selectTool("eraser")} label="Borrador"><IconEraser /></ToolBtn>
        </ToolGroup>

        <ToolGroup>
          {PEN_COLORS.map((c) => {
            const active = penColor === c;
            return (
              <button
                key={c}
                onClick={() => { setPenColor(c); if (tool !== "underline" && tool !== "pen") selectTool("pen"); }}
                className="touch-hit grid h-control-md w-control-md place-items-center rounded-full transition-colors hover:bg-bg-elevated"
                aria-label={`Color ${PEN_COLOR_NAMES[c] || c}`}
                aria-pressed={active}
                title={PEN_COLOR_NAMES[c] || c}
              >
                <span
                  className={cx("h-4 w-4 rounded-full transition-transform", active && "scale-110")}
                  style={{
                    backgroundColor: c,
                    boxShadow: active
                      ? "0 0 0 2px var(--bg-tertiary), 0 0 0 3.5px var(--text-main)"
                      : "inset 0 0 0 1px var(--border-dark)",
                  }}
                />
              </button>
            );
          })}
        </ToolGroup>

        <ToolGroup>
          <ToolBtn active={false} disabled={!canUndo} onClick={undo} label="Deshacer (⌘/Ctrl+Z · doble toque con dos dedos)"><IconUndo /></ToolBtn>
          <ToolBtn active={false} disabled={!canRedo} onClick={redo} label="Rehacer (⇧⌘/Ctrl+Z · doble toque con tres dedos)"><IconRedo /></ToolBtn>
        </ToolGroup>

        <ToolGroup>
          <ToolBtn active={false} onClick={() => zoomBy(1 / 1.25)} label="Alejar"><IconMinus /></ToolBtn>
          <button
            onClick={fit}
            className="touch-hit h-control-md min-w-[44px] rounded-full px-1 text-center font-mono text-xs font-medium tabular-nums text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-main"
            title="Ajustar a ancho"
          >
            {Math.round(zoom * 100)}%
          </button>
          <ToolBtn active={false} onClick={() => zoomBy(1.25)} label="Acercar"><IconPlus /></ToolBtn>
        </ToolGroup>

        <div className="flex shrink-0 items-center gap-1">
          <IconButton
            label="Descargar PDF anotado"
            onClick={download}
            disabled={busy !== "" || loading}
            className="touch-hit"
          >
            <IconDownload />
          </IconButton>
          <Button variant="primary" size="sm" onClick={() => { void save(); }} disabled={busy !== "" || !dirty} loading={busy === "save"}>
            {saveLabel}
          </Button>
        </div>
      </div>

      <div ref={containerRef} style={{ scrollbarGutter: "stable" }} onScroll={onContainerScroll} className="relative flex-1 overflow-auto px-2 py-6 sm:px-4">
        {loading && (
          <div className="grid place-items-center py-16">
            <TerminalLoader label="Cargando documento" />
          </div>
        )}
        {error && !loading && <p className="py-10 text-center text-sm text-accent-red">{error}</p>}
        <div
          ref={pagesRef}
          className="mx-auto flex w-max flex-col items-center gap-4"
          style={selecting ? { touchAction: "pan-x pan-y" } : { ...NO_SELECT, touchAction: "none", cursor }}
          onContextMenu={(e) => { if (!selecting) e.preventDefault(); }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {dims.map((d) => (
            <div key={d.num} className="relative overflow-hidden rounded-lg border border-border-dark">
              <canvas ref={(el) => { pdfCanvas.current.set(d.num, el); }} className="block bg-white" />
              <canvas ref={(el) => { annoCanvas.current.set(d.num, el); }} className="absolute inset-0 block" />
              {selecting && <div ref={(el) => { textLayerEl.current.set(d.num, el); }} className="textLayer bc-pdf-text" />}
            </div>
          ))}
        </div>
      </div>

      {!loading && dims.length > 0 && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-border-dark bg-bg-elevated px-3.5 py-1.5 font-mono text-xs font-medium text-text-secondary shadow-menu">
          {curPage} <span className="text-text-light">/ {dims.length}</span>
        </div>
      )}
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(overlay, document.body);
}


function ToolGroup({ children }: { children: React.ReactNode }) {
  return <div className="flex shrink-0 items-center rounded-full bg-bg-tertiary p-0.5">{children}</div>;
}

function ToolBtn({ active, onClick, label, children, disabled }: { active: boolean; onClick: () => void; label: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      className={cx(
        "touch-hit flex h-control-md min-w-[var(--control-md)] items-center justify-center rounded-full px-1.5 transition-colors disabled:pointer-events-none disabled:opacity-35",
        active ? "bg-bg-inverse text-text-inverse" : "text-text-muted hover:bg-bg-elevated hover:text-text-main",
      )}
    >
      {children}
    </button>
  );
}
