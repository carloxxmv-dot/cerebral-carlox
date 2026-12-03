export type Ctx = CanvasRenderingContext2D;

let measureCtx: Ctx | null = null;
export function measurer(): Ctx {
  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d")!;
  return measureCtx;
}

export function devScale(ctx: Ctx): number {
  const m = ctx.getTransform();
  return Math.hypot(m.a, m.b) || 1;
}

export function setTracking(ctx: Ctx, px: number) {
  const c = ctx as Ctx & { letterSpacing?: string };
  if ("letterSpacing" in c) c.letterSpacing = `${px}px`;
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function wrapLines(ctx: Ctx, text: string, maxW: number): { t: string; w: number }[] {
  const out: { t: string; w: number }[] = [];
  for (const para of text.split("\n")) {
    if (!para) { out.push({ t: "", w: 0 }); continue; }
    const words = para.split(/(\s+)/);
    let line = "";
    const push = () => { const t = line.replace(/\s+$/, ""); out.push({ t, w: ctx.measureText(t).width }); line = ""; };
    for (const word of words) {
      if (!word) continue;
      const cand = line + word;
      if (ctx.measureText(cand.replace(/\s+$/, "")).width <= maxW || !line.trim()) {
        if (ctx.measureText(cand.trim()).width > maxW && !/\s/.test(word)) {
          for (const ch of Array.from(word)) {
            if (ctx.measureText(line + ch).width > maxW && line) push();
            line += ch;
          }
        } else line = cand;
      } else {
        push();
        line = /^\s+$/.test(word) ? "" : word;
      }
    }
    push();
  }
  return out;
}

export function joinedBoxesPath(ctx: Ctx, rects: { l: number; r: number; t: number; b: number }[], radius: number) {
  ctx.beginPath();
  if (!rects.length) return;
  const pts: [number, number][] = [];
  const n = rects.length;
  pts.push([rects[0].l, rects[0].t], [rects[0].r, rects[0].t]);
  for (let i = 0; i < n; i++) {
    pts.push([rects[i].r, rects[i].b]);
    if (i < n - 1) pts.push([rects[i + 1].r, rects[i].b]);
  }
  pts.push([rects[n - 1].l, rects[n - 1].b]);
  for (let i = n - 1; i >= 0; i--) {
    pts.push([rects[i].l, rects[i].t]);
    if (i > 0) pts.push([rects[i - 1].l, rects[i].t]);
  }
  pts.pop();
  const clean: [number, number][] = [];
  for (const p of pts) {
    const q = clean[clean.length - 1];
    if (q && Math.abs(q[0] - p[0]) < 0.5 && Math.abs(q[1] - p[1]) < 0.5) continue;
    clean.push(p);
  }
  const poly: [number, number][] = [];
  for (let i = 0; i < clean.length; i++) {
    const a = clean[(i - 1 + clean.length) % clean.length], b = clean[i], c = clean[(i + 1) % clean.length];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cross) > 0.01) poly.push(b);
  }
  const m = poly.length;
  if (m < 3) return;
  const len = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const start = poly[0], next = poly[1];
  ctx.moveTo((start[0] + next[0]) / 2, (start[1] + next[1]) / 2);
  for (let i = 1; i <= m; i++) {
    const p = poly[i % m], prev = poly[(i - 1) % m], nx = poly[(i + 1) % m];
    const r = Math.min(radius, len(prev, p) / 2, len(p, nx) / 2);
    ctx.arcTo(p[0], p[1], nx[0], nx[1], r);
  }
  ctx.closePath();
}

export function hGradient(ctx: Ctx, x0: number, x1: number, stops: string[]): CanvasGradient {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  stops.forEach((c, i) => g.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), c));
  return g;
}

export function starPath(ctx: Ctx, s: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? s * 0.48 : s;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.closePath();
}
export function heartPath(ctx: Ctx, s: number) {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.95);
  ctx.bezierCurveTo(-s * 1.35, s * 0.05, -s * 0.85, -s * 1.15, 0, -s * 0.45);
  ctx.bezierCurveTo(s * 0.85, -s * 1.15, s * 1.35, s * 0.05, 0, s * 0.95);
  ctx.closePath();
}

export function drawCover(ctx: Ctx, img: CanvasImageSource, iw: number, ih: number, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s, dh = ih * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
