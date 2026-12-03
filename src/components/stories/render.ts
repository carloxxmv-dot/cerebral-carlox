import { contrastOn, GRADIENTS, mix, withAlpha } from "./colors";
import { cssFont, EMOJI_FAMILY, fontById } from "./fonts";
import { devScale, drawCover, heartPath, joinedBoxesPath, measurer, roundRect, setTracking, starPath, wrapLines, type Ctx } from "./paint";
import { drawSticker, stickerSize } from "./stickers";
import { H, TEXT_WRAP, W, type Background, type PhotoEl, type StoryDoc, type StoryElement, type Stroke, type TextEl } from "./types";

export interface AssetSource { src: CanvasImageSource; w: number; h: number }
export type Assets = (key: string) => AssetSource | null;


export interface TextLayout {
  px: number;
  lineH: number;
  lines: { t: string; w: number; x: number; y: number }[];
  boxW: number;
  boxH: number;
  padX: number;
  padY: number;
  w: number;
  h: number;
}

export function layoutText(ctx: Ctx, el: Pick<TextEl, "text" | "font" | "size" | "align">): TextLayout {
  const f = fontById(el.font);
  const px = el.size * f.k;
  ctx.font = cssFont(f, px);
  setTracking(ctx, (f.tracking ?? 0) * px);
  const raw = f.upper ? el.text.toUpperCase() : el.text;
  const wrapped = wrapLines(ctx, raw || " ", TEXT_WRAP);
  const lineH = px * f.lh;
  const boxW = Math.max(px * 0.4, ...wrapped.map((l) => l.w));
  const boxH = wrapped.length * lineH;
  const lines = wrapped.map((l, i) => ({
    ...l,
    x: el.align === "left" ? -boxW / 2 : el.align === "right" ? boxW / 2 - l.w : -l.w / 2,
    y: -boxH / 2 + lineH * (i + 0.5),
  }));
  const padX = px * 0.3, padY = px * 0.12;
  return { px, lineH, lines, boxW, boxH, padX, padY, w: boxW + padX * 2, h: boxH + padY * 2 };
}

export function drawText(ctx: Ctx, el: TextEl, layout?: TextLayout) {
  const f = fontById(el.font);
  const L = layout ?? layoutText(ctx, el);
  const s = devScale(ctx);
  ctx.save();
  ctx.font = cssFont(f, L.px);
  setTracking(ctx, (f.tracking ?? 0) * L.px);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  let ink = el.color;
  if (el.bg !== "none") {
    const fill = el.bg === "solid" ? el.color : withAlpha(el.color, 0.5);
    ink = contrastOn(el.color);
    ctx.fillStyle = fill;
    let group: { l: number; r: number; t: number; b: number }[] = [];
    const flush = () => { if (group.length) { joinedBoxesPath(ctx, group, L.px * 0.3); ctx.fill(); } group = []; };
    L.lines.forEach((ln, i) => {
      if (!ln.t.trim()) { flush(); return; }
      const first = i === 0 || !L.lines[i - 1].t.trim();
      const last = i === L.lines.length - 1 || !L.lines[i + 1].t.trim();
      group.push({
        l: ln.x - L.padX, r: ln.x + ln.w + L.padX,
        t: ln.y - L.lineH / 2 - (first ? L.padY : 0), b: ln.y + L.lineH / 2 + (last ? L.padY : 0),
      });
    });
    flush();
  }

  const yOff = L.px * 0.04;
  const fillAll = () => L.lines.forEach((ln) => ln.t && ctx.fillText(ln.t, ln.x, ln.y + yOff));
  if (el.effect === "glow" && el.bg === "none") {
    ctx.shadowColor = el.color;
    ctx.shadowBlur = L.px * 0.45 * s;
    ctx.fillStyle = mix(el.color, "#FFFFFF", 0.55);
    fillAll();
    ctx.shadowBlur = L.px * 0.18 * s;
    fillAll();
  } else if (el.effect === "shadow") {
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = L.px * 0.16 * s;
    ctx.shadowOffsetY = L.px * 0.05 * s;
    ctx.fillStyle = ink;
    fillAll();
  } else if (el.effect === "outline") {
    ctx.lineJoin = "round";
    ctx.lineWidth = L.px * 0.16;
    ctx.strokeStyle = contrastOn(ink);
    L.lines.forEach((ln) => ln.t && ctx.strokeText(ln.t, ln.x, ln.y + yOff));
    ctx.fillStyle = ink;
    fillAll();
  } else {
    ctx.fillStyle = ink;
    fillAll();
  }
  ctx.restore();
}


const PHOTO_W = 620;
export function photoSize(el: PhotoEl, a: AssetSource | null): { w: number; h: number } {
  if (el.shape === "circle" || el.shape === "heart" || el.shape === "star") return { w: PHOTO_W, h: PHOTO_W };
  if (el.shape === "frame") return { w: PHOTO_W + 60, h: PHOTO_W + 210 };
  const r = a ? a.h / a.w : 1.25;
  return { w: PHOTO_W, h: PHOTO_W * Math.min(1.8, Math.max(0.5, r)) };
}

function drawPhoto(ctx: Ctx, el: PhotoEl, a: AssetSource | null) {
  const { w, h } = photoSize(el, a);
  const s = devScale(ctx);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.3)";
  ctx.shadowBlur = 30 * s;
  ctx.shadowOffsetY = 8 * s;
  const clip = () => {
    if (el.shape === "circle") { ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, Math.PI * 2); }
    else if (el.shape === "heart") heartPath(ctx, w * 0.5);
    else if (el.shape === "star") starPath(ctx, w * 0.55);
    else roundRect(ctx, -w / 2, -h / 2, w, h, el.shape === "rounded" ? 60 : el.shape === "frame" ? 8 : 6);
  };
  if (el.shape === "frame") {
    ctx.fillStyle = "#FBFAF7"; clip(); ctx.fill();
    ctx.shadowColor = "transparent";
    const ix = -w / 2 + 30, iy = -h / 2 + 30, iw = w - 60, ih = w - 60;
    ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
    ctx.fillStyle = "#222"; ctx.fillRect(ix, iy, iw, ih);
    if (a) drawCover(ctx, a.src, a.w, a.h, ix, iy, iw, ih);
    ctx.restore();
    if (el.caption) {
      const f = fontById("journal");
      ctx.font = cssFont(f, 78); ctx.fillStyle = "#222"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(el.caption, 0, iy + ih + 90, iw);
    }
  } else {
    ctx.fillStyle = "#222"; clip(); ctx.fill();
    ctx.shadowColor = "transparent";
    clip(); ctx.clip();
    if (a) drawCover(ctx, a.src, a.w, a.h, -w / 2, -h / 2, w, h);
  }
  ctx.restore();
}


export function elementSize(el: StoryElement, assets: Assets): { w: number; h: number } {
  const ctx = measurer();
  if (el.kind === "text") { const L = layoutText(ctx, el); return { w: L.w, h: L.h }; }
  if (el.kind === "sticker") return stickerSize(ctx, el);
  if (el.kind === "emoji") return { w: 260, h: 260 };
  return photoSize(el, assets(el.asset));
}

export function drawElement(ctx: Ctx, el: StoryElement, assets: Assets) {
  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.rotate(el.rotation);
  ctx.scale(el.scale, el.scale);
  if (el.kind === "text") drawText(ctx, el);
  else if (el.kind === "sticker") drawSticker(ctx, el);
  else if (el.kind === "emoji") {
    ctx.font = `220px ${EMOJI_FAMILY}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(el.char, 0, 10);
  } else drawPhoto(ctx, el, assets(el.asset));
  ctx.restore();
}


function strokePath(ctx: Ctx, p: number[]) {
  ctx.beginPath();
  if (p.length < 4) { ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + 0.01, p[1]); return; }
  ctx.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length - 2; i += 2) {
    const mx = (p[i] + p[i + 2]) / 2, my = (p[i + 1] + p[i + 3]) / 2;
    ctx.quadraticCurveTo(p[i], p[i + 1], mx, my);
  }
  ctx.lineTo(p[p.length - 2], p[p.length - 1]);
}

export function drawStroke(ctx: Ctx, st: Stroke) {
  const s = devScale(ctx);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (st.tool === "fill") {
    ctx.fillStyle = st.color;
    ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.restore();
    return;
  }
  const p = st.points;
  if (!p.length) { ctx.restore(); return; }
  if (st.tool === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "#000"; ctx.lineWidth = st.width * 1.6;
    strokePath(ctx, p); ctx.stroke();
  } else if (st.tool === "marker") {
    ctx.globalAlpha = 0.55;
    ctx.lineCap = "square";
    ctx.strokeStyle = st.color; ctx.lineWidth = st.width * 2.2;
    strokePath(ctx, p); ctx.stroke();
  } else if (st.tool === "neon") {
    ctx.shadowColor = st.color; ctx.shadowBlur = st.width * 1.6 * s;
    ctx.strokeStyle = st.color; ctx.lineWidth = st.width * 1.1;
    strokePath(ctx, p); ctx.stroke();
    ctx.shadowBlur = st.width * 0.6 * s;
    ctx.strokeStyle = mix(st.color, "#FFFFFF", 0.75); ctx.lineWidth = st.width * 0.5;
    strokePath(ctx, p); ctx.stroke();
  } else {
    ctx.strokeStyle = st.color; ctx.lineWidth = st.width;
    strokePath(ctx, p); ctx.stroke();
    if (st.tool === "arrow" && p.length >= 4) {
      const ex = p[p.length - 2], ey = p[p.length - 1];
      let k = p.length - 4;
      while (k > 0 && Math.hypot(ex - p[k], ey - p[k + 1]) < st.width * 3) k -= 2;
      const a = Math.atan2(ey - p[k + 1], ex - p[k]);
      const len = Math.max(28, st.width * 3.2);
      ctx.beginPath();
      ctx.moveTo(ex - Math.cos(a - 0.55) * len, ey - Math.sin(a - 0.55) * len);
      ctx.lineTo(ex, ey);
      ctx.lineTo(ex - Math.cos(a + 0.55) * len, ey - Math.sin(a + 0.55) * len);
      ctx.stroke();
    }
  }
  ctx.restore();
}


export function drawBackground(ctx: Ctx, bg: Background, assets: Assets) {
  ctx.save();
  if (bg.kind === "gradient") {
    const [a, b] = GRADIENTS[bg.index % GRADIENTS.length];
    const g = ctx.createLinearGradient(0, 0, W * 0.35, H);
    g.addColorStop(0, a); g.addColorStop(1, b);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, bg.top); g.addColorStop(1, bg.bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const a = assets(bg.asset);
    if (a) {
      const w = W * bg.scale, h = (W * bg.natH / bg.natW) * bg.scale;
      ctx.translate(bg.x, bg.y);
      ctx.rotate(bg.rotation);
      ctx.drawImage(a.src, -w / 2, -h / 2, w, h);
    }
  }
  ctx.restore();
}

export function mediaBox(bg: Extract<Background, { kind: "media" }>) {
  return { w: W * bg.scale, h: (W * bg.natH / bg.natW) * bg.scale };
}

export const coverScale = (natW: number, natH: number) => Math.max(1, (H / W) / (natH / natW));


export interface RenderOptions {
  scale: number;
  assets: Assets;
  hide?: string | null;
  layer?: HTMLCanvasElement | OffscreenCanvas;
  only?: "background" | "overlay";
}

export function drawStory(ctx: Ctx, doc: StoryDoc, o: RenderOptions) {
  ctx.save();
  ctx.setTransform(o.scale, 0, 0, o.scale, 0, 0);
  if (o.only !== "overlay") drawBackground(ctx, doc.bg, o.assets);
  if (o.only === "background") { ctx.restore(); return; }
  if (doc.strokes.length) {
    const cw = Math.round(W * o.scale), ch = Math.round(H * o.scale);
    const layer = o.layer ?? (typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(cw, ch) : Object.assign(document.createElement("canvas"), { width: cw, height: ch }));
    if (layer.width !== cw || layer.height !== ch) { layer.width = cw; layer.height = ch; }
    const l = layer.getContext("2d") as Ctx;
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.clearRect(0, 0, cw, ch);
    l.setTransform(o.scale, 0, 0, o.scale, 0, 0);
    for (const st of doc.strokes) drawStroke(l, st);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(layer as CanvasImageSource, 0, 0);
    ctx.setTransform(o.scale, 0, 0, o.scale, 0, 0);
  }
  for (const el of doc.elements) if (el.id !== o.hide) drawElement(ctx, el, o.assets);
  ctx.restore();
}

export function hitTest(doc: StoryDoc, x: number, y: number, assets: Assets, slack = 24): StoryElement | null {
  for (let i = doc.elements.length - 1; i >= 0; i--) {
    const el = doc.elements[i];
    const { w, h } = elementSize(el, assets);
    const dx = x - el.x, dy = y - el.y;
    const c = Math.cos(-el.rotation), s = Math.sin(-el.rotation);
    const lx = (dx * c - dy * s) / el.scale, ly = (dx * s + dy * c) / el.scale;
    const pad = slack / el.scale;
    if (Math.abs(lx) <= w / 2 + pad && Math.abs(ly) <= h / 2 + pad) return el;
  }
  return null;
}
