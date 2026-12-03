export const TW = 48;
export const TH = 24;
export const HW = TW / 2;
export const HH = TH / 2;
export const WALL_H = 104;
export const SLAB = 10;

export interface Frame { ox: number; oy: number; width: number; height: number; w: number; d: number }

export function frameFor(w: number, d: number): Frame {
  const ox = d * HW + 14;
  const oy = WALL_H + 16;
  return { ox, oy, width: (w + d) * HW + 28, height: oy + (w + d) * HH + SLAB + 16, w, d };
}

export function P(f: Frame, x: number, y: number, z = 0): [number, number] {
  return [f.ox + (x - y) * HW, f.oy + (x + y) * HH - z];
}

export type Pt = [number, number];

export const headPoint = (f: Frame, x: number, y: number, sitting: boolean): Pt => P(f, x + 0.5, y + 0.5, sitting ? 52 : 58);
type C = CanvasRenderingContext2D;

export function fillPoly(ctx: C, pts: Pt[], color: string) {
  ctx.fillStyle = color;
  const ys = pts.map((p) => p[1]);
  const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y < y1; y++) {
    const cy = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const a = Math.round(xs[i]), b = Math.round(xs[i + 1]);
      if (b > a) ctx.fillRect(a, y, b - a, 1);
    }
  }
}

export function px(ctx: C, x: number, y: number, w: number, h: number, color: string, alpha = 1) {
  if (w <= 0 || h <= 0) return;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  if (alpha !== 1) ctx.globalAlpha = 1;
}

export function line(ctx: C, a: Pt, b: Pt, color: string) {
  ctx.fillStyle = color;
  let x0 = Math.round(a[0]), y0 = Math.round(a[1]);
  const x1 = Math.round(b[0]), y1 = Math.round(b[1]);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (let i = 0; i < 4000; i++) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = k < 0 ? 0 : 255, a = Math.abs(k);
  r = Math.round(r + (t - r) * a); g = Math.round(g + (t - g) * a); b = Math.round(b + (t - b) * a);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export const OUTLINE = "#1A1520";

export interface PrismOpts { top?: string; left?: string; right?: string; outline?: string | null; edges?: boolean }

export function prism(ctx: C, f: Frame, x: number, y: number, w: number, d: number, z: number, h: number, base: string, o: PrismOpts = {}) {
  const t = z + h;
  const A = P(f, x, y, t), B = P(f, x + w, y, t), Cc = P(f, x + w, y + d, t), D = P(f, x, y + d, t);
  const Cb = P(f, x + w, y + d, z), Db = P(f, x, y + d, z), Bb = P(f, x + w, y, z);
  const top = o.top ?? shade(base, 0.16), left = o.left ?? base, right = o.right ?? shade(base, -0.2);
  if (h > 0) {
    fillPoly(ctx, [D, Cc, Cb, Db], left);
    fillPoly(ctx, [Cc, B, Bb, Cb], right);
  }
  fillPoly(ctx, [A, B, Cc, D], top);
  if (o.edges !== false) {
    const hi = shade(top, 0.35);
    line(ctx, D, Cc, hi);
    line(ctx, Cc, B, hi);
    if (h > 1) line(ctx, [Cc[0], Cc[1] + 1], [Cb[0], Cb[1] - 1], shade(left, 0.12));
  }
  if (o.outline !== null) {
    const oc = o.outline ?? shade(base, -0.62);
    const sil: Pt[] = h > 0 ? [A, B, Bb, Cb, Db, D] : [A, B, Cc, D];
    for (let i = 0; i < sil.length; i++) line(ctx, sil[i], sil[(i + 1) % sil.length], oc);
  }
}

export type Plane = "x" | "y" | "floor";

export function onPlane(ctx: C, f: Frame, img: CanvasImageSource, plane: Plane, x: number, y: number, z: number, alpha = 1) {
  const [sx, sy] = P(f, x, y, z);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (plane === "x") ctx.setTransform(1, 0.5, 0, 1, Math.round(sx), Math.round(sy));
  else if (plane === "y") ctx.setTransform(1, -0.5, 0, 1, Math.round(sx), Math.round(sy));
  else ctx.setTransform(1, 0.5, -1, 0.5, Math.round(sx), Math.round(sy));
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

const pool = new Map<string, HTMLCanvasElement>();

export function scratch(key: string, w: number, h: number): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  let c = pool.get(key);
  if (!c || c.width !== w || c.height !== h) {
    c = document.createElement("canvas");
    c.width = w; c.height = h;
    pool.set(key, c);
  }
  const ctx = c.getContext("2d");
  if (ctx) ctx.clearRect(0, 0, w, h);
  return ctx;
}

export function hash(n: number) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
