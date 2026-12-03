import { footprint } from "@/lib/agentes/layout";
import type { LayoutPiece, RoomLayout, RoomState } from "@/lib/agentes/types";
import { HW, P, SLAB, WALL_H, fillPoly, hash, line, onPlane, prism, px, scratch, shade, type Frame, type Pt } from "./iso";
import { GAME_H, GAME_W, drawGame } from "./tv-game";
import type { DayPhase, Daylight } from "@/lib/agentes/daylight";
import { ACCENT_PINK, ACCENT_PINK_D, ACCENT_PINK_L, deskPhase } from "./desk-motion";
import { RACK_BAR_LX, RACK_Z, drawBarbell, drawBenchBase, drawUpright, localFrame } from "./gym";

export interface DrawCtx {
  ctx: CanvasRenderingContext2D;
  f: Frame;
  t: number;
  motion: boolean;
  seatState: Map<string, RoomState>;
  busy: Set<string>;
}

type C = CanvasRenderingContext2D;
type Screen = "code" | "off" | "wait" | "fail" | "track" | "daw" | "mail";

const WOOD = "#C99262", WALNUT = "#4A3022", DARK = "#2A2A30", WHITE = "#F4F1EB", SILVER = "#C9CDD2";

function screenArt(c: C, w: number, h: number, kind: Screen, t: number, motion: boolean) {
  const r = (x: number, y: number, ww: number, hh: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, ww, hh); };
  const ph = motion ? Math.floor(t * 3) : 0;
  if (kind === "off") { r(0, 0, w, h, "#15171D"); r(1, 1, Math.max(1, Math.floor(w / 3)), 1, "#2A2E38"); r(1, 2, 1, Math.max(1, Math.floor(h / 3)), "#2A2E38"); return; }
  if (kind === "code") {
    r(0, 0, w, h, "#0E1220");
    r(0, 0, w, 2, "#1E2436");
    for (let i = 3; i < h - 1; i += 2) {
      const n = i + ph;
      const ind = (n * 3) % 5;
      const len = 3 + ((n * 7) % Math.max(4, w - 6));
      r(1 + ind, i, Math.min(len, w - 2 - ind), 1, n % 5 === 0 ? "#B8F23A" : n % 3 === 0 ? "#68E8FA" : n % 4 === 0 ? "#FF5FC8" : "#8FA3C7");
    }
    if (motion && Math.floor(t * 4) % 2 === 0) r(2 + ((ph * 5) % Math.max(1, w - 4)), h - 2, 1, 1, "#FFFFFF");
    return;
  }
  if (kind === "mail") {
    r(0, 0, w, h, "#F4F1EA"); r(0, 0, w, 2, "#B8F23A");
    for (let i = 3; i < h - 1; i += 2) r(1, i, Math.max(2, ((i * 5 + ph) % (w - 3)) + 1), 1, i === 3 ? "#26242B" : "#9A958C");
    return;
  }
  if (kind === "wait") { r(0, 0, w, h, "#16233F"); r(Math.floor(w / 2) - 1, Math.floor(h / 2) - 1, 3, 3, "#2F6BFF"); return; }
  if (kind === "fail") { r(0, 0, w, h, "#2A0E0C"); r(Math.floor(w / 2) - 1, 1, 2, h - 3, "#FF4433"); return; }
  if (kind === "track") {
    const hz = Math.floor(h * 0.45);
    r(0, 0, w, hz, "#7EC8F2"); r(0, hz - 3, w, 3, "#A9DBF7");
    r(0, hz, w, h - hz, "#3E9E4A");
    const mid = w / 2 + (motion ? Math.round(Math.sin(t * 0.9) * 3) : 0);
    for (let y = hz; y < h; y++) {
      const k = (y - hz) / Math.max(1, h - hz);
      const half = 2 + k * w * 0.42;
      r(Math.round(mid - half), y, Math.round(half * 2), 1, "#55555D");
      if ((y + ph) % 4 < 2) { r(Math.round(mid - half) - 1, y, 1, 1, "#FF3030"); r(Math.round(mid + half), y, 1, 1, "#FF3030"); }
      if ((y + ph) % 3 === 0) r(Math.round(mid), y, 1, 1, "#FFFFFF");
    }
    r(Math.round(mid) - 2, h - 4, 5, 3, "#D7261E"); r(Math.round(mid) - 1, h - 5, 3, 1, "#1A1A1E");
    return;
  }
  r(0, 0, w, h, "#141820");
  r(0, 0, w, 2, "#22283A");
  for (let i = 0; i < w - 2; i++) {
    const v = Math.max(1, Math.round(Math.abs(Math.sin(i * 0.7 + ph * 0.8)) * (h / 2 - 2)));
    r(1 + i, Math.floor(h / 2) - v, 1, v * 2, i % 7 === 0 ? "#FF6A1A" : "#FF5FC8");
  }
  r(1 + ((ph * 3) % Math.max(1, w - 2)), 2, 1, h - 3, "#FFFFFF");
}

function faceX(d: DrawCtx, key: string, x0: number, x1: number, y: number, zTop: number, zBot: number, paint: (c: C, w: number, h: number) => void) {
  const w = Math.max(1, Math.round((x1 - x0) * HW)), h = Math.max(1, Math.round(zTop - zBot));
  const c = scratch(key, w, h);
  if (!c) return;
  paint(c, w, h);
  onPlane(d.ctx, d.f, c.canvas, "x", x0, y, zTop);
}

function faceY(d: DrawCtx, key: string, x: number, y0: number, y1: number, zTop: number, zBot: number, paint: (c: C, w: number, h: number) => void) {
  const w = Math.max(1, Math.round((y1 - y0) * HW)), h = Math.max(1, Math.round(zTop - zBot));
  const c = scratch(key, w, h);
  if (!c) return;
  paint(c, w, h);
  onPlane(d.ctx, d.f, c.canvas, "y", x, y1, zTop);
}

function ellipse(ctx: C, f: Frame, cx: number, cy: number, rx: number, ry: number, z: number, n = 28): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push(P(f, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z)); }
  return out;
}

function shadowOn(ctx: C, f: Frame, cx: number, cy: number, rx: number, ry: number, a = 0.2) {
  ctx.globalAlpha = a;
  fillPoly(ctx, ellipse(ctx, f, cx, cy, rx, ry, 0), "#000000");
  ctx.globalAlpha = 1;
}

function cyl(ctx: C, f: Frame, cx: number, cy: number, r: number, z: number, h: number, base: string, top?: string) {
  const n = 32;
  const bot: Pt[] = [], tp: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (Math.cos(a) + Math.sin(a) >= -0.05) { bot.push(P(f, cx + Math.cos(a) * r, cy + Math.sin(a) * r, z)); tp.push(P(f, cx + Math.cos(a) * r, cy + Math.sin(a) * r, z + h)); }
  }
  const order = (pts: Pt[]) => pts.sort((a, b) => a[0] - b[0]);
  const side = [...order(bot)].concat([...order(tp)].reverse());
  fillPoly(ctx, side, base);
  const topPts = ellipse(ctx, f, cx, cy, r, r, z + h, n);
  fillPoly(ctx, topPts, top ?? shade(base, 0.18));
  const oc = shade(base, -0.6);
  for (let i = 0; i < topPts.length; i++) line(ctx, topPts[i], topPts[(i + 1) % topPts.length], oc);
  const b = order(bot);
  for (let i = 0; i + 1 < b.length; i++) line(ctx, b[i], b[i + 1], oc);
  if (b.length) { line(ctx, b[0], order(tp)[0], oc); line(ctx, b[b.length - 1], order(tp)[tp.length - 1], oc); }
}

const SCREEN_FOR: Record<RoomState, Screen> = { trabajando: "code", te_necesita: "wait", espera: "wait", fallo: "fail", sin_encargo: "off", sin_senal: "off" };

const LAPTOPS = ["#C9CDD2", "#5A5E66", "#E7CFB4", "#2E3446", "#C9CDD2", "#B9C7D6"];
const MONITORS: [string, string][] = [["#BFC3C9", "#E4E6EA"], ["#1C1C22", "#3A3A44"], ["#BFC3C9", "#E4E6EA"], ["#F2F2F4", "#FFFFFF"], ["#1C1C22", "#3A3A44"], ["#BFC3C9", "#E4E6EA"]];

function desk(d: DrawCtx, p: LayoutPiece) {
  deskBase(d, p);
  if (p.agentId) DESK_EXTRA[p.agentId]?.(d, p);
}

function deskBase(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t, motion } = d;
  const { x, y } = p;
  const st = d.seatState.get(p.id);
  const kind = st ? SCREEN_FOR[st] : "off";
  const v = (Math.abs(p.x * 7 + p.y * 3) + Number(p.id.replace(/\D/g, "") || 0)) % 6;
  shadowOn(ctx, f, x + 1, y + 0.5, 1.05, 0.5, 0.12);
  for (const [lx, ly] of [[0.07, 0.1], [1.87, 0.1], [0.07, 0.82], [1.87, 0.82]]) prism(ctx, f, x + lx, y + ly, 0.06, 0.06, 0, 17, DARK, { edges: false });
  prism(ctx, f, x + 0.03, y + 0.06, 1.94, 0.88, 17, 2, v % 2 ? "#E9D3B4" : WHITE);
  const [mon, monL] = MONITORS[v];
  prism(ctx, f, x + 0.36, y + 0.2, 0.28, 0.18, 19, 1, monL, { edges: false });
  prism(ctx, f, x + 0.47, y + 0.22, 0.06, 0.05, 20, 8, mon, { edges: false });
  prism(ctx, f, x + 0.08, y + 0.18, 0.84, 0.07, 27, 17, mon);
  faceX(d, `scr-${p.id}`, x + 0.11, x + 0.89, y + 0.25, 42, 29, (c, w, h) => screenArt(c, w, h, kind, t, motion));
  prism(ctx, f, x + 0.22, y + 0.58, 0.56, 0.18, 19, 1, v === 1 || v === 4 ? "#2A2A30" : "#ECECEE", { edges: false });
  prism(ctx, f, x + 0.84, y + 0.62, 0.08, 0.12, 19, 1, "#ECECEE", { edges: false });
  const lap = LAPTOPS[v];
  prism(ctx, f, x + 1.2, y + 0.4, 0.56, 0.36, 19, 1, lap, { edges: false });
  prism(ctx, f, x + 1.2, y + 0.36, 0.56, 0.04, 20, 11, shade(lap, -0.15));
  faceX(d, `lap-${p.id}`, x + 1.23, x + 1.73, y + 0.4, 30, 22, (c, w, h) => screenArt(c, w, h, kind === "code" ? "mail" : kind, t + 5, motion));
  const accent = ["#FF6A1A", "#2F6BFF", "#B8F23A", "#FF5FC8", "#68E8FA", "#FFE135"][v];
  if (v % 3 === 0) {
    cyl(ctx, f, x + 1.86, y + 0.22, 0.07, 19, 5, "#F4F1EB");
    for (const [lx, ly] of [[-3, -4], [1, -6], [3, -3]]) { const [sx, sy] = P(f, x + 1.86, y + 0.22, 24); px(ctx, sx + lx, sy + ly, 3, 3, "#2E8B3A"); px(ctx, sx + lx, sy + ly, 1, 1, "#6BD26F"); }
  } else if (v % 3 === 1) {
    const [hx, hy] = P(f, x + 1.86, y + 0.3, 20);
    px(ctx, hx - 3, hy - 5, 7, 2, "#1A1A1E"); px(ctx, hx - 4, hy - 4, 2, 5, "#1A1A1E"); px(ctx, hx + 3, hy - 4, 2, 5, "#1A1A1E"); px(ctx, hx - 4, hy - 1, 2, 2, accent);
  } else {
    prism(ctx, f, x + 1.83, y + 0.18, 0.09, 0.09, 19, 5, accent, { edges: false });
    prism(ctx, f, x + 1.74, y + 0.6, 0.18, 0.12, 19, 2, "#E8C24A", { edges: false });
  }
}

const PS_BG = ["#E2365B", "#7A3CFF", "#1FA2FF", "#FF8A1F"];

function photoshopArt(c: C, w: number, h: number, panel: boolean, now: number, motion: boolean) {
  const t = Math.max(0, now);
  const r = (x: number, y: number, ww: number, hh: number, col: string) => { if (ww > 0 && hh > 0) { c.fillStyle = col; c.fillRect(x, y, ww, hh); } };
  const target = motion ? Math.floor(t / 2.4) % 3 : 1;
  const bg = PS_BG[motion ? Math.floor(t / 1.8) % PS_BG.length : 0];
  r(0, 0, w, h, "#454545");
  r(0, 0, w, 1, "#6A6A6A");
  r(0, 0, 2, 1, "#31A8FF");
  const thumbs: [string, string][] = [["#FFFFFF", "#FFE135"], ["#0B0B10", bg], [bg, shade(bg, -0.35)]];
  if (panel) {
    r(1, 0, 5, 1, "#8A8A8A");
    r(0, 1, w, 6, "#262626");
    const m = 5, mx = Math.floor((w - m) / 2);
    r(mx, 1, m, m, bg); r(mx, 5, m, 1, shade(bg, -0.35));
    r(mx + 1, 1, m - 2, 1, "#FFFFFF"); r(mx + 2, 3, 1, 1, "#0B0B10"); r(mx + 1, 4, 3, 2, "#0B0B10");
    r(0, 7, w, 1, "#6A6A6A"); r(1, 7, 4, 1, "#9A9A9A");
    thumbs.forEach(([a, b], i) => {
      const y = 8 + i * 2;
      if (y >= h) return;
      r(0, y, w, 2, i === target ? "#2F6BFF" : i % 2 ? "#4D4D4D" : "#454545");
      r(1, y, 1, 1, "#E0E0E0");
      r(3, y, 3, 1, a); r(3, y + 1, 3, 1, b);
      r(7, y, Math.min(w - 8, 4 + ((i * 3) % 5)), 1, i === target ? "#FFFFFF" : "#BDBDBD");
    });
    return;
  }
  r(0, 1, 2, h - 1, "#3A3A3A");
  for (let j = 2; j < h - 1; j += 2) r(0, j, 2, 1, j === 4 ? "#31A8FF" : "#B0B0B0");
  r(w - 4, 1, 4, h - 1, "#3A3A3A");
  thumbs.forEach(([a, b], i) => {
    const y = 2 + i * 3;
    if (y + 1 >= h) return;
    if (i === target) r(w - 4, y - 1, 4, 3, "#2F6BFF");
    r(w - 3, y, 2, 1, a); r(w - 3, y + 1, 2, 1, b);
  });
  r(2, 1, w - 6, h - 1, "#242424");
  const S = Math.max(6, Math.min(h - 3, w - 8));
  const ox = 2 + Math.floor((w - 6 - S) / 2), oy = 1 + Math.floor((h - 1 - S) / 2);
  r(ox, oy, S, S, bg);
  r(ox, oy + S - Math.round(S * 0.3), S, Math.round(S * 0.3), shade(bg, -0.35));
  const hw = 2 * Math.max(1, Math.round(S * 0.15)), hx = Math.round((S - hw) / 2), hy = Math.round(S * 0.3);
  r(ox + hx, oy + hy, hw, hw, "#0B0B10");
  r(ox + hx, oy + hy, 1, 1, bg); r(ox + hx + hw - 1, oy + hy, 1, 1, bg);
  const sy = hy + hw, inset = Math.round(S * 0.25);
  r(ox + inset, oy + sy, S - 2 * inset, 1, "#0B0B10");
  r(ox + inset - 1, oy + sy + 1, S - 2 * inset + 2, S - sy - 1, "#0B0B10");
  r(ox + Math.round(S / 2) - 1, oy + sy + 1, 2, 1, "#E8C24A");
  r(ox + 1, oy + 1, S - 2, 1, "#FFFFFF");
  r(ox + 1, oy + 2, Math.round(S * 0.4), 1, "#FFE135");
  const boxes: [number, number, number, number][] = [[0, 0, S, 4], [hx - 1, hy - 1, hw + 2, hw + 2], [inset - 2, sy - 1, S - 2 * inset + 4, S - sy + 1]];
  const [bx, by, bw, bh] = boxes[target];
  const ants = motion ? Math.floor(t * 6) : 0;
  const per: [number, number][] = [];
  for (let i = 0; i < bw; i++) per.push([bx + i, by]);
  for (let i = 1; i < bh; i++) per.push([bx + bw - 1, by + i]);
  for (let i = bw - 2; i >= 0; i--) per.push([bx + i, by + bh - 1]);
  for (let i = bh - 2; i > 0; i--) per.push([bx, by + i]);
  per.forEach(([qx, qy], i) => r(ox + qx, oy + qy, 1, 1, (i + ants) % 4 < 2 ? "#FFFFFF" : "#111111"));
  const kx = ox + bx + bw - 1 + (motion ? Math.round(Math.sin(t * 2.1) * 2) : 0);
  const ky = oy + by + bh - 1 + (motion ? Math.round(Math.cos(t * 1.7) * 1.5) : 0);
  r(kx, ky, 1, 3, "#FFFFFF"); r(kx + 1, ky + 1, 1, 1, "#FFFFFF");
}

function slab(ctx: C, f: Frame, a: Pt, b: Pt, dep: number, z: number, h: number, base: string) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const nx = ((a[1] - b[1]) / len) * dep, ny = ((b[0] - a[0]) / len) * dep;
  const at = P(f, a[0], a[1], z + h), ab = P(f, a[0], a[1], z), bt = P(f, b[0], b[1], z + h), bb = P(f, b[0], b[1], z);
  const ct = P(f, a[0] - nx, a[1] - ny, z + h), dt = P(f, b[0] - nx, b[1] - ny, z + h), db = P(f, b[0] - nx, b[1] - ny, z);
  fillPoly(ctx, [at, bt, bb, ab], base);
  fillPoly(ctx, [bt, dt, db, bb], shade(base, -0.2));
  fillPoly(ctx, [ct, dt, bt, at], shade(base, 0.16));
  const sil = [at, ct, dt, db, bb, ab];
  for (let i = 0; i < sil.length; i++) line(ctx, sil[i], sil[(i + 1) % sil.length], shade(base, -0.62));
}

function faceAngled(d: DrawCtx, key: string, a: Pt, b: Pt, zTop: number, zBot: number, paint: (c: C, w: number, h: number) => void) {
  const [sx, sy] = P(d.f, a[0], a[1], zTop), [ex, ey] = P(d.f, b[0], b[1], zTop);
  const w = Math.max(1, Math.round(ex - sx)), h = Math.max(1, Math.round(zTop - zBot));
  const c = scratch(key, w, h);
  if (!c) return;
  paint(c, w, h);
  d.ctx.save();
  d.ctx.imageSmoothingEnabled = false;
  d.ctx.setTransform(1, (ey - sy) / (ex - sx), 0, 1, Math.round(sx), Math.round(sy));
  d.ctx.drawImage(c.canvas, 0, 0);
  d.ctx.restore();
}

function deskDesign(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t, motion } = d;
  const { x, y } = p;
  const st = d.seatState.get(p.id);
  const kind = st ? SCREEN_FOR[st] : "off";
  const art = (panel: boolean) => (c: C, w: number, h: number) => kind === "code" ? photoshopArt(c, w, h, panel, t, motion) : screenArt(c, w, h, kind, t + (panel ? 5 : 0), motion);
  const MON = "#2A2A32", MON_L = "#45454F";
  shadowOn(ctx, f, x + 1, y + 0.5, 1.05, 0.5, 0.12);
  for (const [lx, ly] of [[0.07, 0.1], [1.87, 0.1], [0.07, 0.82], [1.87, 0.82]]) prism(ctx, f, x + lx, y + ly, 0.06, 0.06, 0, 17, DARK, { edges: false });
  prism(ctx, f, x + 0.03, y + 0.06, 1.94, 0.88, 17, 2, "#E9D3B4");
  prism(ctx, f, x + 0.36, y + 0.16, 0.3, 0.2, 19, 1, MON_L, { edges: false });
  prism(ctx, f, x + 0.48, y + 0.18, 0.06, 0.05, 20, 7, MON, { edges: false });
  prism(ctx, f, x + 1.32, y + 0.2, 0.3, 0.2, 19, 1, MON_L, { edges: false });
  prism(ctx, f, x + 1.44, y + 0.24, 0.06, 0.05, 20, 7, MON, { edges: false });
  prism(ctx, f, x + 0.05, y + 0.18, 0.92, 0.07, 26, 18, MON);
  faceX(d, `ps-${p.id}`, x + 0.08, x + 0.94, y + 0.25, 43, 28, art(false));
  const a: Pt = [x + 1.04, y + 0.24], b: Pt = [x + 1.9, y + 0.4];
  slab(ctx, f, a, b, 0.07, 26, 18, MON);
  const ins = (k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  faceAngled(d, `ps2-${p.id}`, ins(0.035), ins(0.965), 43, 28, art(true));
  prism(ctx, f, x + 0.2, y + 0.56, 0.6, 0.18, 19, 1, "#2A2A30", { edges: false });
  prism(ctx, f, x + 0.86, y + 0.6, 0.08, 0.12, 19, 1, "#2A2A30", { edges: false });
  cyl(ctx, f, x + 1.78, y + 0.7, 0.07, 19, 5, "#ECECF1");
}

const SOFA = "#363640";
const SOFA_SEAT = "#44444F";

function sofa(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const { x, y } = p;
  shadowOn(ctx, f, x + 2, y + 1.2, 2.15, 0.95, 0.2);
  for (const [lx, ly] of [[0.1, 0.1], [1.2, 0.1], [3.82, 1.86], [0.1, 1.86]]) prism(ctx, f, x + lx, y + ly, 0.07, 0.07, 0, 3, "#C9A030", { edges: false });
  prism(ctx, f, x + 0.04, y + 0.06, 1.3, 1.9, 3, 6, shade(SOFA, -0.25));
  prism(ctx, f, x + 1.34, y + 0.9, 2.62, 1.06, 3, 6, shade(SOFA, -0.25));
  prism(ctx, f, x + 0.08, y + 0.1, 1.22, 1.6, 9, 4, SOFA_SEAT);
  prism(ctx, f, x + 1.36, y + 0.94, 1.16, 0.74, 9, 4, SOFA_SEAT);
  prism(ctx, f, x + 2.54, y + 0.94, 1.14, 0.74, 9, 4, SOFA_SEAT);
  line(ctx, P(f, x + 0.12, y + 0.55, 13), P(f, x + 1.26, y + 0.55, 13), shade(SOFA, -0.35));
  prism(ctx, f, x + 0.25, y + 0.2, 0.5, 0.3, 13, 2, "#E9D9B8", { edges: false });
  for (const [cx, col] of [[0.3, "#2E8B3A"], [1.9, "#E9D9B8"], [3.18, "#FF6A1A"]] as [number, string][]) cushion(d, x + cx, y + 1.5, col);
}

function cushion(d: DrawCtx, x: number, y: number, col: string) {
  const { ctx, f } = d;
  prism(ctx, f, x, y, 0.44, 0.16, 13, 18, col, { top: shade(col, 0.18) });
  line(ctx, P(f, x + 0.05, y + 0.16, 29), P(f, x + 0.39, y + 0.16, 29), shade(col, 0.3));
  const [mx, my] = P(f, x + 0.22, y + 0.16, 22);
  px(ctx, mx, my, 1, 1, shade(col, -0.3));
}

function sofaFront(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const { x, y } = p;
  prism(ctx, f, x + 0.04, y + 1.68, 3.92, 0.3, 3, 23, SOFA, { top: "#5A5A66" });
  for (let i = 1; i < 3; i++) { line(ctx, P(f, x + i * 1.3, y + 1.98, 6), P(f, x + i * 1.3, y + 1.98, 25), shade(SOFA, -0.4)); line(ctx, P(f, x + i * 1.3, y + 1.68, 26), P(f, x + i * 1.3, y + 1.98, 26), shade(SOFA, -0.3)); }
  prism(ctx, f, x + 3.7, y + 0.9, 0.3, 1.08, 3, 16, SOFA, { top: "#5A5A66" });
}

function puff(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  shadowOn(ctx, f, p.x + 0.5, p.y + 0.5, 0.42, 0.42, 0.2);
  cyl(ctx, f, p.x + 0.5, p.y + 0.5, 0.34, 0, 12, "#D9C49C", "#EADBB9");
  const ring = ellipse(ctx, f, p.x + 0.5, p.y + 0.5, 0.34, 0.34, 6, 32).filter((_, i) => i % 4 === 0);
  for (const [a, b] of ring) px(ctx, a, b, 1, 1, "#B39E76");
}

function tv(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const { x, y } = p;
  shadowOn(ctx, f, x + 2, y + 0.4, 2, 0.35, 0.16);
  prism(ctx, f, x + 0.05, y + 0.05, 3.9, 0.62, 0, 13, WALNUT, { top: "#6B4A33" });
  faceX(d, `cab-${p.id}`, x + 0.08, x + 3.92, y + 0.67, 12, 2, (c, w, h) => {
    c.fillStyle = shade(WALNUT, 0.05); c.fillRect(0, 0, w, h);
    c.fillStyle = shade(WALNUT, -0.25);
    for (let i = 2; i < w; i += 3) c.fillRect(i, 1, 1, h - 2);
    c.fillStyle = "#C9A030";
    for (let k = 1; k < 4; k++) c.fillRect(Math.round((k * w) / 4) - 1, Math.floor(h / 2), 2, 1);
  });
  prism(ctx, f, x + 1.25, y + 0.22, 1.5, 0.14, 13, 3, "#18181C");
  prism(ctx, f, x + 3.17, y + 0.18, 0.1, 0.36, 13, 12, "#18181C");
  prism(ctx, f, x + 3.08, y + 0.16, 0.09, 0.4, 13, 16, "#F4F4F6");
  prism(ctx, f, x + 3.27, y + 0.16, 0.09, 0.4, 13, 16, "#F4F4F6");
  prism(ctx, f, x + 0.52, y + 0.2, 0.36, 0.3, 13, 2, "#E8C24A");
  prism(ctx, f, x + 0.55, y + 0.22, 0.3, 0.26, 15, 2, "#2F6BFF");
  cyl(ctx, f, x + 1.02, y + 0.35, 0.09, 13, 7, "#ECE6DA");
  fillPoly(ctx, ellipse(ctx, f, x + 1.02, y + 0.35, 0.14, 0.14, 24, 12), "#3FAE4A");
}

const GOLD = "#E8C24A", GOLD_L = "#FFE58A", GOLD_D = "#A8842A", SHOP = "#5E9E3A", SHOP_L = "#95BF47";
const SHOP_S = ["01111", "10000", "10000", "01110", "00001", "00001", "11110"];

function studioSculpture(d: DrawCtx, x: number, y: number) {
  const { ctx, f } = d;
  prism(ctx, f, x, y, 0.4, 0.3, 13, 2, GOLD_D, { top: GOLD });
  prism(ctx, f, x + 0.04, y + 0.04, 0.32, 0.22, 15, 2, GOLD, { top: GOLD_L });
  prism(ctx, f, x + 0.05, y + 0.07, 0.3, 0.16, 17, 10, SHOP, { top: SHOP_L, right: "#3E7A26" });
  faceX(d, `shop-${x}`, x + 0.05, x + 0.35, y + 0.23, 27, 17, (c, w, h) => {
    c.fillStyle = SHOP; c.fillRect(0, 0, w, h);
    c.fillStyle = "#FFFFFF";
    const ox = Math.floor((w - 5) / 2), oy = Math.max(0, Math.floor((h - 7) / 2));
    SHOP_S.forEach((row, j) => row.split("").forEach((b, i) => { if (b === "1") c.fillRect(ox + i, oy + j, 1, 1); }));
  });
  const [hx, hy] = P(f, x + 0.2, y + 0.15, 27);
  px(ctx, hx - 3, hy - 1, 1, 2, OUTLINE_T); px(ctx, hx + 2, hy - 1, 1, 2, OUTLINE_T);
  px(ctx, hx - 3, hy - 4, 1, 3, GOLD); px(ctx, hx + 2, hy - 4, 1, 3, GOLD_D);
  px(ctx, hx - 2, hy - 5, 4, 1, GOLD_L);
  px(ctx, hx - 3, hy - 5, 1, 1, OUTLINE_T); px(ctx, hx + 2, hy - 5, 1, 1, OUTLINE_T); px(ctx, hx - 2, hy - 6, 4, 1, OUTLINE_T);
  const [sx, sy] = P(f, x + 0.36, y + 0.3, 15);
  px(ctx, sx - 2, sy - 1, 1, 1, GOLD_L);
}

const OUTLINE_T = "#1A1520";

export function drawWallTv(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t, motion } = d;
  const x = p.x;
  const watching = Array.from(d.busy).some((id) => id.startsWith("sofa") || id.startsWith("puff"));
  prism(ctx, f, x + 0.66, 0, 2.68, 0.05, 30, 40, "#0E0E12");
  faceX(d, `tv-${p.id}`, x + 0.7, x + 3.3, 0.05, 68, 32, (c, w, h) => {
    if (watching || motion) {
      const g = scratch("tv-game", GAME_W, GAME_H);
      if (g) { drawGame(g, motion ? t : 4); c.imageSmoothingEnabled = false; c.drawImage(g.canvas, 0, 0, w, h); }
      if (!watching) { c.fillStyle = "rgba(10,10,14,0.45)"; c.fillRect(0, 0, w, h); }
    } else screenArt(c, w, h, "off", t, motion);
  });
  const glow = P(f, x + 2, 0.4, 0);
  ctx.globalAlpha = 0.06;
  fillPoly(ctx, ellipse(ctx, f, x + 2, 1.2, 1.6, 1, 0), "#7EC8F2");
  ctx.globalAlpha = 1;
  void glow;
}

const FONT: Record<string, string[]> = {
  W: ["10001", "10001", "10101", "10101", "01010"],
  E: ["111", "100", "111", "100", "111"],
  T: ["111", "010", "010", "010", "010"],
  G: ["111", "100", "101", "101", "111"],
  R: ["110", "101", "110", "101", "101"],
  A: ["010", "101", "111", "101", "101"],
  S: ["111", "100", "111", "001", "111"],
  '"': ["1010", "1010", "0000", "0000", "0000"],
  " ": ["0", "0", "0", "0", "0"],
};

export function drawRug(ctx: C, f: Frame, p: LayoutPiece) {
  const [w, dd] = footprint(p);
  const x0 = p.x + 0.08, y0 = p.y + 0.08, x1 = p.x + w - 0.08, y1 = p.y + dd - 0.08;
  ctx.globalAlpha = 0.2;
  fillPoly(ctx, [P(f, x0 + 0.05, y0 + 0.08), P(f, x1 + 0.05, y0 + 0.08), P(f, x1 + 0.05, y1 + 0.08), P(f, x0 + 0.05, y1 + 0.08)], "#000000");
  ctx.globalAlpha = 1;
  fillPoly(ctx, [P(f, x0, y0), P(f, x1, y0), P(f, x1, y1), P(f, x0, y1)], "#2C9A38");
  const n = Math.round((x1 - x0) * (y1 - y0) * 260);
  for (let i = 0; i < n; i++) {
    const u = hash(i * 1.7 + p.x), v = hash(i * 3.3 + p.y);
    const [sx, sy] = P(f, x0 + u * (x1 - x0), y0 + v * (y1 - y0));
    const k = hash(i * 7.1);
    px(ctx, sx, sy, 1, 1, k > 0.75 ? "#4CC457" : k > 0.45 ? "#38AE44" : k > 0.2 ? "#24862F" : "#1C6E27");
  }
  const edge = [P(f, x0, y0), P(f, x1, y0), P(f, x1, y1), P(f, x0, y1)];
  for (let i = 0; i < 4; i++) {
    const a = edge[i], b = edge[(i + 1) % 4];
    const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    for (let s = 0; s < steps; s += 2) px(ctx, a[0] + ((b[0] - a[0]) * s) / steps + (hash(s + i) > 0.5 ? 1 : 0), a[1] + ((b[1] - a[1]) * s) / steps + (hash(s * 3 + i) > 0.5 ? 1 : 0), 1, 1, "#1C6E27");
  }
  const label = '"WET GRASS"';
  const k = 2;
  let tw = 0;
  for (const ch of label) tw += ((FONT[ch] ?? FONT[" "])[0].length + 1) * k;
  const W = Math.round((x1 - x0) * HW), H = Math.round((y1 - y0) * HW);
  const c = scratch("rug-text", W, H);
  if (!c) return;
  let cx = Math.max(0, Math.round((W - tw) / 2));
  const cy = Math.round(H / 2 - (5 * k) / 2);
  for (const ch of label) {
    const g = FONT[ch] ?? FONT[" "];
    for (let j = 0; j < 5; j++) for (let i = 0; i < g[j].length; i++) if (g[j][i] === "1") {
      c.fillStyle = "#F4F8F1"; c.fillRect(cx + i * k, cy + j * k, k, k);
      c.fillStyle = "#CFE3CB"; if (hash(cx + i * 13 + j * 7) > 0.55) c.fillRect(cx + i * k + k, cy + j * k + 1, 1, 1);
    }
    cx += (g[0].length + 1) * k;
  }
  onPlane(ctx, f, c.canvas, "floor", x0, y0, 0);
}

function rug() { return; }

function f1(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t, motion } = d;
  const { x, y } = p;
  const on = d.busy.has(p.id);
  shadowOn(ctx, f, x + 0.5, y + 1, 0.55, 1, 0.18);
  prism(ctx, f, x + 0.12, y + 0.22, 0.76, 1.66, 0, 3, "#4A4E58");
  prism(ctx, f, x + 0.25, y + 0.28, 0.5, 0.26, 3, 4, "#2A2D34");
  for (let i = 0; i < 3; i++) prism(ctx, f, x + 0.3 + i * 0.15, y + 0.42, 0.08, 0.06, 7, 4, SILVER, { edges: false });
  prism(ctx, f, x + 0.46, y + 0.04, 0.08, 0.08, 0, 27, "#2A2D34");
  prism(ctx, f, x - 0.34, y + 0.1, 0.06, 0.6, 27, 19, "#121216");
  faceY(d, `f1l-${p.id}`, x - 0.28, y + 0.12, y + 0.68, 45, 28, (c, w, h) => { screenArt(c, w, h, "track", on ? t + 1 : 0, on && motion); if (!on) { c.fillStyle = "rgba(8,8,12,0.62)"; c.fillRect(0, 0, w, h); } });
  prism(ctx, f, x - 0.26, y + 0.02, 1.52, 0.06, 27, 19, "#121216");
  faceX(d, `f1c-${p.id}`, x - 0.23, x + 1.23, y + 0.08, 45, 28, (c, w, h) => { screenArt(c, w, h, "track", on ? t : 0, on && motion); if (!on) { c.fillStyle = "rgba(8,8,12,0.62)"; c.fillRect(0, 0, w, h); } });
  prism(ctx, f, x + 1.28, y + 0.1, 0.03, 0.6, 27, 19, "#3A3D45");
  prism(ctx, f, x + 0.45, y + 0.62, 0.1, 0.22, 9, 9, "#2A2D34");
  const turn = on && motion ? Math.round(Math.sin(t * 2.3) * 1.5) : 0;
  faceX(d, `whl-${p.id}`, x + 0.2, x + 0.8, y + 0.8, 27, 16, (c, w, h) => {
    c.fillStyle = "#1A1420"; c.fillRect(1, 1, w - 2, h - 3); c.fillRect(0, 2, w, h - 5);
    c.fillStyle = "#2C2C33"; c.fillRect(2, 2, w - 4, h - 5); c.fillRect(1, 3, w - 2, h - 7);
    c.fillStyle = "#141418"; c.fillRect(3, 3, w - 6, h - 7);
    c.fillStyle = on ? "#B8F23A" : "#3A3D45"; c.fillRect(Math.floor(w / 2) - 2, 4, 4, 2);
    c.fillStyle = "#FF6A1A"; c.fillRect(Math.floor(w / 2) - 1 + turn, 1, 2, 1);
    c.fillStyle = "#FF3030"; c.fillRect(3, h - 4, 1, 1); c.fillRect(w - 4, h - 4, 1, 1);
  });
  prism(ctx, f, x + 0.2, y + 1.16, 0.6, 0.56, 3, 8, "#1A1A1E");
  prism(ctx, f, x + 0.16, y + 1.16, 0.1, 0.56, 6, 7, "#C8102E");
  prism(ctx, f, x + 0.74, y + 1.16, 0.1, 0.56, 6, 7, "#C8102E");
}

function f1Front(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const { x, y } = p;
  prism(ctx, f, x + 0.18, y + 1.7, 0.64, 0.16, 5, 19, "#1A1A1E");
  prism(ctx, f, x + 0.18, y + 1.7, 0.1, 0.16, 8, 16, "#C8102E", { edges: false });
  prism(ctx, f, x + 0.72, y + 1.7, 0.1, 0.16, 8, 16, "#C8102E", { edges: false });
  prism(ctx, f, x + 0.36, y + 1.72, 0.28, 0.12, 24, 7, "#1A1A1E");
  const [hx, hy] = P(f, x + 0.5, y + 1.86, 28);
  px(ctx, hx - 1, hy, 3, 2, "#3A3A43");
}

function domino(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t, motion } = d;
  const { x, y } = p;
  shadowOn(ctx, f, x + 1, y + 1, 0.95, 0.95, 0.18);
  prism(ctx, f, x + 0.6, y + 0.6, 0.8, 0.8, 0, 2, "#3A2414");
  prism(ctx, f, x + 0.86, y + 0.86, 0.28, 0.28, 2, 12, "#4A2C18");
  prism(ctx, f, x + 0.06, y + 0.06, 1.88, 1.88, 14, 3, "#6A4026");
  fillPoly(ctx, [P(f, x + 0.2, y + 0.2, 17), P(f, x + 1.8, y + 0.2, 17), P(f, x + 1.8, y + 1.8, 17), P(f, x + 0.2, y + 1.8, 17)], "#1F6B4A");
  const tiles: [number, number, boolean][] = [[0.6, 0.9, true], [0.78, 0.9, true], [0.96, 0.9, true], [1.14, 0.9, true], [0.9, 0.62, false], [0.9, 1.25, false], [1.4, 1.45, false]];
  for (const [dx, dy, along] of tiles) {
    prism(ctx, f, x + dx, y + dy, along ? 0.16 : 0.08, along ? 0.08 : 0.16, 17, 1, "#F7F3EA", { outline: "#8C8578", edges: false });
    const [sx, sy] = P(f, x + dx + (along ? 0.08 : 0.04), y + dy + (along ? 0.04 : 0.08), 18);
    px(ctx, sx, sy, 1, 1, "#222222");
  }
  prism(ctx, f, x + 1.5, y + 0.36, 0.12, 0.12, 17, 7, "#E8A33C", { edges: false });
  prism(ctx, f, x + 0.3, y + 1.0, 0.12, 0.12, 17, 7, "#E8A33C", { edges: false });
  prism(ctx, f, x + 1.25, y + 0.25, 0.3, 0.14, 17, 3, "#5A3216");
  const [bx, by] = P(f, x + 1.4, y + 0.32, 20); px(ctx, bx - 4, by, 9, 1, "#C9A030");
  for (const [ax, ay] of [[0.4, 1.45], [1.5, 0.75]]) {
    cyl(ctx, f, x + ax, y + ay, 0.17, 17, 3, "#6E747C", "#9AA0A8");
    const [sx, sy] = P(f, x + ax, y + ay, 20);
    px(ctx, sx - 6, sy - 2, 10, 3, "#1A1420");
    px(ctx, sx - 5, sy - 1, 8, 1, "#7A4A24"); px(ctx, sx - 5, sy - 2, 8, 1, "#9A6232");
    px(ctx, sx - 1, sy - 2, 2, 2, "#C8102E"); px(ctx, sx - 1, sy - 2, 1, 1, "#E8C24A");
    const hot = motion && Math.floor(t * 2 + ax * 3) % 3 === 0;
    px(ctx, sx + 2, sy - 2, 2, 2, hot ? "#FFD08A" : "#FF6A1A");
    px(ctx, sx + 3, sy - 3, 1, 1, "#9A9AA2");
    if (motion) for (let i = 0; i < 9; i++) {
      const k = (t * 6 + i * 2.6) % 26;
      const wob = Math.round(Math.sin(k * 0.45 + i + ax) * (1 + k / 10));
      const a = Math.max(0, 0.7 - k / 32);
      px(ctx, sx + 3 + wob, sy - 4 - k, k > 8 ? 2 : 1, k > 14 ? 2 : 1, "#E8E8F0", a);
    }
  }
  for (let i = 0; i < 3; i++) prism(ctx, f, x + 0.3, y + 0.5 + i * 0.02, 0.1, 0.1, 17 + i, 1, ["#C8102E", "#2F6BFF", "#F4F4F6"][i], { edges: false });
}

function kitchenCounter(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t, motion } = d;
  const y0 = p.y;
  const cooking = d.busy.has(p.id);
  prism(ctx, f, 0.04, y0, 0.9, 3, 0, 20, "#2B2E36");
  faceY(d, `kc-${p.id}`, 0.94, y0, y0 + 3, 19, 1, (c, w, h) => {
    c.fillStyle = "#2F333C"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#1D1F25";
    for (let i = 0; i <= 6; i++) c.fillRect(Math.round((i * w) / 6), 0, 1, h);
    c.fillRect(0, 5, w, 1);
    c.fillStyle = SILVER;
    for (let i = 0; i < 6; i++) { c.fillRect(Math.round(((i + 0.5) * w) / 6) - 2, 2, 4, 1); c.fillRect(Math.round(((i + 0.5) * w) / 6) - 2, 9, 4, 1); }
  });
  prism(ctx, f, 0, y0 - 0.02, 1, 3.02, 20, 3, "#EEEAE3");
  for (let i = 0; i < 14; i++) { const [sx, sy] = P(f, 0.1 + hash(i) * 0.8, y0 + hash(i * 3) * 3, 23); px(ctx, sx, sy, 2, 1, "#D2CCC2"); }
  fillPoly(ctx, [P(f, 0.25, y0 + 2.15, 23), P(f, 0.8, y0 + 2.15, 23), P(f, 0.8, y0 + 2.85, 23), P(f, 0.25, y0 + 2.85, 23)], "#9AA0A8");
  fillPoly(ctx, [P(f, 0.3, y0 + 2.2, 23), P(f, 0.75, y0 + 2.2, 23), P(f, 0.75, y0 + 2.8, 23), P(f, 0.3, y0 + 2.8, 23)], "#7A8088");
  prism(ctx, f, 0.12, y0 + 2.45, 0.06, 0.06, 23, 9, SILVER, { edges: false });
  prism(ctx, f, 0.12, y0 + 2.45, 0.22, 0.05, 31, 2, SILVER, { edges: false });
  fillPoly(ctx, [P(f, 0.15, y0 + 0.25, 23), P(f, 0.85, y0 + 0.25, 23), P(f, 0.85, y0 + 1.0, 23), P(f, 0.15, y0 + 1.0, 23)], "#121216");
  for (const [rx, ry] of [[0.35, 0.45], [0.65, 0.8], [0.35, 0.8], [0.65, 0.45]]) {
    const pts = ellipse(ctx, f, rx, y0 + ry, 0.1, 0.1, 23, 14);
    const col = cooking && motion && Math.floor(t * 3 + rx * 10) % 2 === 0 ? "#FF6A1A" : "#3A3A42";
    for (let i = 0; i < pts.length; i++) line(ctx, pts[i], pts[(i + 1) % pts.length], col);
  }
  prism(ctx, f, 0.18, y0 + 1.3, 0.5, 0.42, 23, 15, "#B8BCC4");
  prism(ctx, f, 0.18, y0 + 1.3, 0.5, 0.42, 38, 2, "#2B2E36", { edges: false });
  const [lx, ly] = P(f, 0.68, y0 + 1.5, 34);
  px(ctx, lx, ly, 1, 1, "#FF4433");
  prism(ctx, f, 0.55, y0 + 1.42, 0.12, 0.12, 23, 4, "#FFFFFF", { edges: false });
  if (motion) for (let i = 0; i < 3; i++) { const k = (t * 3 + i * 1.7) % 8; const [sx, sy] = P(f, 0.61, y0 + 1.48, 28 + k); px(ctx, sx + (i % 2), sy, 1, 1, "#E6E6EA", 0.5 - k / 18); }
  prism(ctx, f, 0.02, y0 + 3.02, 0.96, 0.96, 0, 62, "#C9CED3");
  faceY(d, `fr-${p.id}`, 0.98, y0 + 3.02, y0 + 3.98, 61, 1, (c, w, h) => {
    c.fillStyle = "#C3C8CE"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#9CA2AA"; c.fillRect(0, 22, w, 1); c.fillRect(3, 6, 1, 12); c.fillRect(3, 26, 1, 18);
    c.fillStyle = "#E4E7EA"; c.fillRect(w - 3, 0, 1, h);
  });
}

function island(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const { x, y } = p;
  shadowOn(ctx, f, x + 0.5, y + 1.5, 0.55, 1.55, 0.16);
  prism(ctx, f, x + 0.1, y + 0.08, 0.8, 2.84, 0, 21, "#1E2026");
  faceY(d, `isl-${p.id}`, x + 0.9, y + 0.08, y + 2.92, 21, 1, (c, w, h) => {
    c.fillStyle = "#24272E"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#C9A030"; c.fillRect(0, 2, w, 1);
    c.fillStyle = "#1A1C22"; for (let i = 3; i < w; i += 4) c.fillRect(i, 4, 1, h - 5);
  });
  prism(ctx, f, x, y, 1, 3, 21, 3, "#F3F0EA");
  prism(ctx, f, x, y + 2.9, 1, 0.1, 0, 21, "#F3F0EA");
  for (let i = 0; i < 12; i++) { const [sx, sy] = P(f, x + 0.1 + hash(i * 2.3) * 0.8, y + hash(i * 4.1) * 3, 24); px(ctx, sx, sy, 3, 1, "#D6D0C6"); }
  prism(ctx, f, x + 0.3, y + 0.5, 0.35, 0.35, 24, 3, "#F4F1EB");
  for (const [dx, dy, col] of [[0.38, 0.6, "#FF6A1A"], [0.5, 0.68, "#FFE135"], [0.45, 0.52, "#B8F23A"]] as [number, number, string][]) { const [sx, sy] = P(f, x + dx, y + dy, 28); px(ctx, sx - 1, sy - 1, 3, 3, col); }
  cyl(ctx, f, x + 0.5, y + 2.3, 0.1, 24, 6, "#2E8B3A");
  for (let i = 0; i < 3; i++) {
    const sy = y + 0.5 + i;
    const [a] = [P(f, x + 1.35, sy, 0)];
    line(ctx, a, P(f, x + 1.35, sy, 14), "#2A2A30");
    cyl(ctx, f, x + 1.35, sy, 0.17, 14, 3, "#C99262", "#DDAA78");
  }
}

function studioDesk(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t, motion } = d;
  const y0 = p.y;
  const on = d.busy.has(p.id) || d.busy.has("keys-1") || Array.from(d.busy).some((id) => id.startsWith("mic"));
  shadowOn(ctx, f, 0.5, y0 + 1.5, 0.5, 1.5, 0.14);
  for (const ly of [0.08, 2.86]) for (const lx of [0.08, 0.86]) prism(ctx, f, lx, y0 + ly, 0.06, 0.06, 0, 18, DARK, { edges: false });
  prism(ctx, f, 0.08, y0 + 0.1, 0.84, 2.8, 6, 2, "#A8743F");
  prism(ctx, f, 0.2, y0 + 0.3, 0.55, 0.7, 8, 7, "#2A2A30");
  prism(ctx, f, 0.2, y0 + 1.3, 0.55, 0.9, 8, 5, "#C8372D");
  const [l1x, l1y] = P(f, 0.75, y0 + 0.55, 12);
  px(ctx, l1x, l1y, 1, 1, on ? "#B8F23A" : "#3A3D45"); px(ctx, l1x + 2, l1y - 1, 1, 1, "#FF6A1A");
  prism(ctx, f, 0.04, y0 + 0.05, 0.92, 2.9, 18, 2, WOOD);
  for (const sy of [0.12, 2.38]) {
    prism(ctx, f, 0.16, y0 + sy, 0.5, 0.5, 20, 18, "#1C1C20");
    faceY(d, `hs7-${p.id}-${sy}`, 0.66, y0 + sy, y0 + sy + 0.5, 37, 21, (c, w, h) => {
      c.fillStyle = "#24242A"; c.fillRect(0, 0, w, h);
      const pulse = on && motion && Math.floor(t * 6) % 2 === 0 ? 1 : 0;
      const cx = Math.floor(w / 2), cy = h - 6;
      for (let yy = -5; yy <= 5; yy++) for (let xx = -5; xx <= 5; xx++) {
        const r2 = xx * xx + yy * yy;
        if (r2 <= 25) { c.fillStyle = r2 <= (4 - pulse) * (4 - pulse) ? "#F6F6F4" : r2 <= 20 ? "#D9DADD" : "#8E9096"; c.fillRect(cx + xx, cy + yy, 1, 1); }
      }
      c.fillStyle = "#C9CBD0"; c.fillRect(cx - 1, cy - 1, 2, 2);
      c.fillStyle = "#6A6D74"; c.fillRect(cx - 1, 2, 3, 3); c.fillStyle = "#E8E8EA"; c.fillRect(cx, 3, 1, 1);
      c.fillStyle = "#FFFFFF"; c.fillRect(1, h - 2, 2, 1);
    });
  }
  prism(ctx, f, 0.4, y0 + 1.42, 0.12, 0.16, 20, 6, DARK, { edges: false });
  prism(ctx, f, 0.32, y0 + 0.82, 0.06, 1.36, 26, 19, "#141418");
  faceY(d, `daw-${p.id}`, 0.38, y0 + 0.85, y0 + 2.15, 44, 27, (c, w, h) => screenArt(c, w, h, on ? "daw" : "off", t, motion));
  prism(ctx, f, 0.62, y0 + 1.2, 0.2, 0.6, 20, 1, "#ECECEE", { edges: false });
  prism(ctx, f, 0.58, y0 + 0.75, 0.28, 0.3, 20, 3, "#C8372D");
  prism(ctx, f, 0.56, y0 + 2.0, 0.3, 0.3, 20, 2, "#26242B");
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const [sx, sy] = P(f, 0.63 + i * 0.12, y0 + 2.07 + j * 0.12, 22);
    px(ctx, sx, sy, 2, 1, on && motion && Math.floor(t * 4 + i + j * 2) % 3 === 0 ? ["#FF5FC8", "#68E8FA", "#FFE135", "#B8F23A"][i + j * 2] : "#55515E");
  }
}

function keyboardStand(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t, motion } = d;
  const { x, y } = p;
  const on = d.busy.has(p.id);
  shadowOn(ctx, f, x + 1, y + 0.5, 0.95, 0.4, 0.14);
  for (const [a, b] of [[0.3, 1.7], [1.7, 0.3]] as [number, number][]) {
    line(ctx, P(f, x + a, y + 0.5, 0), P(f, x + b, y + 0.5, 14), "#2A2A30");
    line(ctx, P(f, x + a, y + 0.52, 0), P(f, x + b, y + 0.52, 14), "#1A1A1E");
  }
  prism(ctx, f, x + 0.06, y + 0.18, 1.88, 0.64, 14, 3, "#2A2A30");
  const keys = 24, x1 = x + 0.12, x2 = x + 1.88, z = 17;
  for (let j = 0; j < keys; j++) {
    const a = x1 + ((x2 - x1) * j) / keys, b = x1 + ((x2 - x1) * (j + 1)) / keys;
    const lit = on && motion && Math.floor(t * 6 + j * 0.3) % keys === j;
    fillPoly(ctx, [P(f, a, y + 0.42, z), P(f, b, y + 0.42, z), P(f, b, y + 0.78, z), P(f, a, y + 0.78, z)], lit ? "#B8F23A" : "#F6F6F4");
    line(ctx, P(f, b, y + 0.42, z), P(f, b, y + 0.78, z), "#B9B9C0");
    if (j % 7 !== 2 && j % 7 !== 6 && j < keys - 1) fillPoly(ctx, [P(f, b - 0.02, y + 0.42, z + 1), P(f, b + 0.02, y + 0.42, z + 1), P(f, b + 0.02, y + 0.6, z + 1), P(f, b - 0.02, y + 0.6, z + 1)], "#16161A");
  }
  for (let i = 0; i < 8; i++) { const [sx, sy] = P(f, x + 0.2 + i * 0.12, y + 0.3, 17); px(ctx, sx, sy, 1, 1, ["#FF6A1A", "#68E8FA", "#B8F23A", "#FFE135", "#FF5FC8", "#F4F4F6", "#FF6A1A", "#68E8FA"][i]); }
  fillPoly(ctx, [P(f, x + 1.3, y + 0.22, 17), P(f, x + 1.8, y + 0.22, 17), P(f, x + 1.8, y + 0.36, 17), P(f, x + 1.3, y + 0.36, 17)], on ? "#68E8FA" : "#2C3140");
}

function micStand(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const cx = p.x + 0.45, cy = p.y + 0.5;
  shadowOn(ctx, f, cx, cy, 0.3, 0.3, 0.16);
  for (const [dx, dy] of [[0.3, 0.15], [-0.15, 0.3], [-0.15, -0.3]]) line(ctx, P(f, cx, cy, 4), P(f, cx + dx, cy + dy, 0), "#2A2A30");
  const [bx, by] = P(f, cx, cy, 0), [tx, ty] = P(f, cx, cy, 40);
  px(ctx, bx, ty, 2, by - ty, "#2A2A30");
  px(ctx, bx, ty, 1, by - ty, "#4A4A55");
  line(ctx, [tx, ty], P(f, cx + 0.42, cy, 46), "#2A2A30");
  const [mx, my] = P(f, cx + 0.42, cy, 46);
  px(ctx, mx - 2, my - 4, 5, 8, "#1A1420");
  px(ctx, mx - 1, my - 3, 3, 4, "#A8ADB6"); px(ctx, mx - 1, my - 2, 3, 1, "#C7CBD1"); px(ctx, mx - 1, my + 1, 3, 2, "#2A2A30");
  ctx.globalAlpha = 0.5;
  const ring = ellipse(ctx, f, cx + 0.62, cy, 0.01, 0.14, 46, 18).map(([sx, sy], i) => [sx, sy - Math.sin((i / 18) * Math.PI * 2) * 5] as Pt);
  for (let i = 0; i < ring.length; i++) line(ctx, ring[i], ring[(i + 1) % ring.length], "#3B3843");
  ctx.globalAlpha = 1;
}

function motorbike(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const { x, y } = p;
  shadowOn(ctx, f, x + 1, y + 0.5, 1.05, 0.28, 0.26);
  const W = 50, H = 32;
  const c = scratch(`moto-${p.id}`, W, H);
  if (!c) return;
  const r = (xx: number, yy: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(xx, yy, w, h); };
  const poly = (pts: Pt[], col: string) => fillPoly(c, pts, col);
  const ln = (a: Pt, b: Pt, col: string, wd = 1) => { for (let k = 0; k < wd; k++) line(c, [a[0], a[1] + k], [b[0], b[1] + k], col); };
  const wheel = (cx: number, cy: number, front: boolean) => {
    for (let yy = -9; yy <= 9; yy++) for (let xx = -9; xx <= 9; xx++) {
      const d2 = xx * xx + yy * yy;
      if (d2 > 85) continue;
      r(cx + xx, cy + yy, 1, 1, d2 > 56 ? (yy < -5 && xx < 0 ? "#2E2E34" : "#141416") : d2 > 42 ? "#2FC23E" : "#1C1C20");
    }
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3; ln([cx, cy], [cx + Math.round(Math.cos(a) * 6), cy + Math.round(Math.sin(a) * 6)], "#2FC23E"); }
    for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) { const d2 = xx * xx + yy * yy; if (d2 <= 16 && d2 >= 9) r(cx + xx, cy + yy, 1, 1, "#B9BEC6"); }
    r(cx - 1, cy - 1, 3, 3, "#8A8F98"); r(cx, cy, 1, 1, "#E4E6EA");
    if (front) { r(cx + 2, cy - 5, 3, 3, "#C8372D"); r(cx + 2, cy - 5, 1, 1, "#FF6A5A"); }
  };
  ln([30, 23], [41, 23], "#9AA0A8", 2);
  r(33, 22, 6, 1, "#2A2A30");
  wheel(10, 22, true); wheel(41, 22, false);
  ln([11, 22], [17, 7], "#C9A030", 2); ln([13, 22], [19, 7], "#8A6A20", 1);
  poly([[19, 13], [30, 12], [32, 22], [21, 23]], "#1E1E24");
  for (let i = 0; i < 3; i++) r(22 + i * 3, 15, 2, 5, "#34343C");
  ln([22, 24], [35, 22], "#C9CDD2", 2);
  poly([[33, 14], [40, 11], [41, 14], [34, 17]], "#C9CDD2"); r(39, 11, 2, 3, "#6A6F78");
  poly([[13, 11], [23, 12], [25, 21], [17, 22], [14, 17]], "#17171B");
  poly([[6, 11], [11, 6], [19, 5], [25, 9], [24, 13], [14, 13], [8, 13]], "#2FC23E");
  poly([[8, 12], [14, 13], [24, 13], [23, 14], [13, 15]], "#1E8A2A");
  poly([[9, 8], [12, 6], [18, 6], [14, 8]], "#6BE07A");
  r(6, 10, 3, 2, "#FFF6C8"); r(6, 10, 1, 1, "#FFFFFF"); r(9, 11, 2, 1, "#FFF6C8");
  for (const [nx, ny] of [[15, 10], [17, 10], [19, 10], [21, 10]]) r(nx, ny, 1, 2, "#FFFFFF");
  poly([[11, 6], [14, 1], [18, 1], [17, 5]], "#4A5E72"); r(14, 2, 3, 1, "#9FB2C2");
  r(16, 3, 2, 2, "#141416"); r(18, 4, 4, 1, "#141416");
  poly([[19, 5], [28, 5], [29, 10], [21, 11]], "#141416"); r(21, 6, 6, 1, "#2FC23E"); r(22, 5, 4, 1, "#3A3A44");
  poly([[28, 6], [36, 7], [36, 9], [29, 10]], "#24242A"); r(29, 6, 6, 1, "#3A3A44");
  poly([[35, 7], [47, 2], [48, 3], [39, 10], [35, 10]], "#2FC23E"); poly([[36, 9], [43, 6], [39, 10]], "#1E8A2A");
  r(46, 2, 2, 1, "#FF3030");
  r(26, 18, 3, 1, "#8A8F98");
  const img = c.getImageData(0, 0, W, H), a = img.data;
  const solid = (xx: number, yy: number) => xx >= 0 && yy >= 0 && xx < W && yy < H && a[(yy * W + xx) * 4 + 3] > 0;
  c.fillStyle = "#1A1420";
  const out: [number, number][] = [];
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (!solid(xx, yy) && (solid(xx - 1, yy) || solid(xx + 1, yy) || solid(xx, yy - 1) || solid(xx, yy + 1))) out.push([xx, yy]);
  for (const [xx, yy] of out) c.fillRect(xx, yy, 1, 1);
  onPlane(ctx, f, c.canvas, "x", x - 0.04, y + 0.5, 32);
}

function leafAt(ctx: C, x: number, y: number, dir: -1 | 1, col: string, light: string) {
  const rows = [[3, 3], [1, 7], [0, 9], [0, 9], [1, 7], [3, 3]];
  rows.forEach(([a, w], j) => px(ctx, x + a - 1, y + j, w + 2, 1, "#123A18"));
  px(ctx, x + 2, y - 1, 5, 1, "#123A18"); px(ctx, x + 2, y + 6, 5, 1, "#123A18");
  rows.forEach(([a, w], j) => px(ctx, x + a, y + j, w, 1, col));
  for (let j = 1; j < 5; j++) px(ctx, x + 4 + (dir > 0 ? Math.floor(j / 2) : -Math.floor(j / 2)), y + j, 1, 1, "#123A18");
  px(ctx, x + 1, y + 1, 3, 1, light);
  px(ctx, x + (dir > 0 ? 8 : 0), y + 3, 1, 1, "#123A18");
}

const FROND: [number, number, number][] = [[-1, 0.8, 16], [1, 0.8, 16], [-1, 1.4, 12], [1, 1.4, 13], [-1, 0.45, 14], [1, 0.5, 14], [-0.35, 2, 9], [0.45, 1.9, 10]];

function palm(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t, motion } = d;
  const cx = p.x + 0.5, cy = p.y + 0.5;
  shadowOn(ctx, f, cx, cy, 0.34, 0.34, 0.18);
  const [bx, by] = P(f, cx, cy, 12);
  const sway = motion ? Math.sin(t * 0.8 + p.x * 1.7) * 0.8 : 0;
  const top = 30;
  for (let k = 0; k < top; k++) {
    const lean = Math.round(Math.sin((k / top) * 1.4) * 2 + (k / top) * sway);
    px(ctx, bx - 1 + lean, by - k, 3, 1, OUTLINE_T);
    px(ctx, bx + lean, by - k, 1, 1, k % 4 === 0 ? "#6E4A2A" : "#9A6A3C");
  }
  const crown: Pt = [bx + Math.round(2 + sway), by - top];
  const frond = (dir: number, rise: number, len: number, back: boolean) => {
    const col = back ? "#24702F" : "#2E8B3A", light = back ? "#2E8B3A" : "#55C060";
    for (let s = 0; s <= len; s++) {
      const fx = crown[0] + dir * s, fy = crown[1] - rise * s + 0.075 * s * s;
      px(ctx, fx, fy - 1, 1, 3, "#123A18");
      px(ctx, fx, fy, 1, 1, col);
      if (s > 2 && s % 2 === 0) {
        const l = Math.max(2, 5 - Math.floor(s / 5));
        for (let k = 1; k <= l; k++) { px(ctx, fx + Math.sign(dir) * Math.floor(k / 3), fy + k, 1, 1, k === 1 ? light : col); }
      }
    }
  };
  FROND.slice(4).forEach(([dir, rise, len]) => frond(dir, rise, len, true));
  cyl(ctx, f, cx, cy, 0.24, 0, 12, "#C8794A", "#D98E5E");
  const [rx, ry] = P(f, cx, cy, 12);
  px(ctx, rx - 7, ry - 1, 15, 2, "#4A3524");
  const [mx, my] = P(f, cx, cy, 6);
  px(ctx, mx - 8, my, 17, 1, "#A8603A");
  FROND.slice(0, 4).forEach(([dir, rise, len]) => frond(dir, rise, len, false));
  px(ctx, crown[0] - 1, crown[1] - 1, 3, 2, "#6E4A2A");
}

function plant(d: DrawCtx, p: LayoutPiece) {
  if (p.variant === 1) return palm(d, p);
  const { ctx, f, t, motion } = d;
  const cx = p.x + 0.5, cy = p.y + 0.5;
  shadowOn(ctx, f, cx, cy, 0.32, 0.32, 0.18);
  const [bx, by] = P(f, cx, cy, 14);
  const sway = motion ? Math.round(Math.sin(t * 0.9 + p.x)) : 0;
  px(ctx, bx, by - 22, 1, 22, "#24702F"); px(ctx, bx - 4, by - 14, 1, 14, "#24702F"); px(ctx, bx + 4, by - 16, 1, 16, "#24702F");
  const leaves: [number, number, -1 | 1, number][] = [[-12, -30, -1, 0], [2, -38, 1, 1], [8, -24, 1, 2], [-14, -16, -1, 1], [6, -12, 1, 0], [-5, -22, -1, 2], [-4, -40, -1, 0], [12, -32, 1, 1]];
  const back = leaves.slice(0, 4), front = leaves.slice(4);
  for (const [lx, ly] of leaves) line(ctx, [bx, by - 2], [bx + lx + 4 + (ly < -20 ? sway : 0), by + ly + 3], "#24702F");
  for (const [lx, ly, dir] of back) leafAt(ctx, bx + lx + (ly < -20 ? sway : 0), by + ly, dir, "#1C5A26", "#2E8B3A");
  cyl(ctx, f, cx, cy, 0.22, 0, 14, "#E9E3D8", "#F6F2EA");
  const [sx, sy] = P(f, cx, cy, 14);
  px(ctx, sx - 6, sy - 1, 13, 2, "#4A3524");
  for (const [lx, ly, dir, k] of front) { const [col, light] = [["#2E8B3A", "#55C060"], ["#3FAE4A", "#7AD97F"], ["#24702F", "#3FAE4A"]][k]; leafAt(ctx, bx + lx + (ly < -20 ? sway : 0), by + ly, dir, col, light); }
}

function lamp(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const cx = p.x + 0.5, cy = p.y + 0.5;
  cyl(ctx, f, cx, cy, 0.2, 0, 2, "#E8E4DC");
  const [bx, by] = P(f, cx, cy, 2), [, ty] = P(f, cx, cy, 64);
  px(ctx, bx, ty, 2, by - ty, "#2A2A30"); px(ctx, bx, ty, 1, by - ty, "#4A4A55");
  cyl(ctx, f, cx, cy, 0.24, 62, 12, "#F5E6C6", "#FFF3D6");
  const [lx, ly] = P(f, cx, cy, 62);
  px(ctx, lx - 6, ly, 13, 1, "#FFE7A3");
}

function coffeeTable(d: DrawCtx, p: LayoutPiece) {
  const [w, dd] = footprint(p);
  prism(d.ctx, d.f, p.x + 0.1, p.y + 0.1, w - 0.2, dd - 0.2, 0, 8, "#2E2F35");
}

function speaker(d: DrawCtx, p: LayoutPiece) {
  prism(d.ctx, d.f, p.x + 0.25, p.y + 0.25, 0.5, 0.5, 14, 18, "#1C1C20");
  prism(d.ctx, d.f, p.x + 0.45, p.y + 0.45, 0.1, 0.1, 0, 14, DARK, { edges: false });
}

const dogCache = new Map<string, HTMLCanvasElement>();

function dogSprite(breath: number, ear: number, tail: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = `${breath}${ear}${tail}`;
  const hit = dogCache.get(key);
  if (hit) return hit;
  const W = 46, H = 24;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  if (!c) return null;
  const r = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x + 5, y + 1, w, h); };
  const T = "#C9894A", TL = "#E2A766", TD = "#9A6330", K = "#1F1A19", KL = "#3C3230";
  const b = breath;
  for (let yy = 0; yy < 9; yy++) {
    const half = Math.round(Math.sqrt(Math.max(0, 1 - ((yy - 4.5) / 5) ** 2)) * 12);
    r(23 - half, 9 + yy - b * (yy < 4 ? 1 : 0), half * 2, 1, T);
  }
  r(13, 9 - b, 20, 4, K); r(15, 8 - b, 15, 1, K); r(16, 9 - b, 10, 1, KL);
  r(28, 11, 7, 6, T); r(30, 12, 4, 3, TD); r(27, 16, 8, 2, TL);
  r(34 + tail, 15, 4, 2, K); r(37 + tail, 16, 2, 2, TD);
  r(13, 17, 10, 1, TD);
  r(2, 17, 12, 3, T); r(2, 19, 12, 1, TD); r(2, 17, 1, 3, TL); r(5, 17, 1, 2, TD); r(9, 17, 1, 2, TD);
  r(4, 10, 11, 8, T); r(9, 9, 6, 4, K); r(5, 11, 5, 3, TL);
  r(-3, 13, 9, 4, T); r(-3, 13, 6, 2, K); r(-4, 13, 2, 2, "#0A0808"); r(-2, 16, 6, 1, TD);
  r(6, 12, 3, 1, "#2A1A14"); r(8, 13, 1, 1, "#2A1A14");
  if (ear) { r(8, 8, 5, 3, K); r(9, 9, 3, 1, TD); } else { r(9, 7, 4, 3, K); r(10, 5, 3, 2, K); r(11, 4, 1, 1, K); r(10, 7, 2, 2, TD); }
  r(13, 7, 4, 3, K); r(14, 5, 3, 2, K); r(15, 4, 1, 1, K); r(14, 7, 2, 2, TD);
  r(0, 18, 10, 2, T); r(0, 19, 10, 1, TD); r(-1, 18, 2, 2, TL);
  const img = c.getImageData(0, 0, W, H), a = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] > 0;
  const out: [number, number][] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) out.push([x, y]);
  c.fillStyle = "#1A1420";
  for (const [x, y] of out) c.fillRect(x, y, 1, 1);
  dogCache.set(key, cv);
  return cv;
}

function dog(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t, motion } = d;
  const cx = p.x + 1, cy = p.y + 0.5;
  shadowOn(ctx, f, cx, cy, 0.7, 0.35, 0.2);
  const breath = motion && Math.sin(t * 2.4) > 0 ? 1 : 0;
  const ear = motion && Math.floor(t / 7) % 3 === 1 && (t % 7) < 0.6 ? 1 : 0;
  const tail = motion && Math.floor(t / 11) % 2 === 1 && (t % 11) < 1.2 ? (Math.floor(t * 6) % 2) : 0;
  const img = dogSprite(breath, ear, tail);
  const [sx, sy] = P(f, cx, cy);
  if (img) ctx.drawImage(img, Math.round(sx - 23), Math.round(sy - 19));
  const Z = ["1111", "0010", "0100", "1111"];
  if (motion) for (let i = 0; i < 3; i++) {
    const k = (t * 0.45 + i / 3) % 1;
    const zx = Math.round(sx - 14 - k * 8 + Math.sin((t + i) * 2) * 2), zy = Math.round(sy - 16 - k * 20);
    const s = k > 0.45 ? 2 : 1;
    ctx.globalAlpha = 0.95 - k * 0.8;
    for (const [col, grow] of [["#1A1420", 1], ["#FFFFFF", 0]] as [string, number][]) {
      ctx.fillStyle = col;
      for (let j = 0; j < 4; j++) for (let q = 0; q < 4; q++) if (Z[j][q] === "1") ctx.fillRect(zx + q * s - grow, zy + j * s - grow, s + grow * 2, s + grow * 2);
    }
    ctx.globalAlpha = 1;
  }
}

export const DIGITS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001", "111100111001111", "111100111101111", "111001010010010", "111101111101111", "111101111001111"];
const BILL = "#56A85C", BILL_L = "#9AD98E", BILL_D = "#2C6B34", BAND = "#E8C24A";

function adsArt(c: C, w: number, h: number, t: number, motion: boolean) {
  const r = (x: number, y: number, ww: number, hh: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, ww, hh); };
  const ph = motion ? Math.floor(t * 2.5) : 3;
  r(0, 0, w, h, "#F3F5F9");
  r(0, 0, w, 2, "#1877F2"); r(1, 0, 2, 1, "#FFFFFF");
  r(1, 3, 5, 1, "#26242B"); r(w - 5, 3, 4, 1, "#1F9D55");
  const base = h - 2, bars = Math.floor((w - 2) / 2);
  r(1, base, w - 2, 1, "#B9C0CC");
  for (let i = 0; i < bars; i++) {
    const last = i === bars - 1;
    const full = 2 + Math.round((i * (base - 7)) / Math.max(1, bars - 1));
    const hh = last ? Math.min(full, 1 + (ph % (full + 2))) : full;
    r(1 + i * 2, base - hh, 1, hh, last ? "#FFE135" : "#1877F2");
  }
  if (motion && Math.floor(t * 4) % 2 === 0) r(w - 2, 3, 1, 1, "#26242B");
}

function moneyStack(ctx: C, f: Frame, x: number, y: number, w: number, dd: number, z: number, h: number, band = true) {
  if (h <= 0) return;
  const b0 = y + dd * 0.4, b1 = y + dd * 0.58;
  const part = (y0: number, y1: number) => prism(ctx, f, x, y0, w, y1 - y0, z, h, BILL, { top: BILL_L, outline: BILL_D });
  part(y, b0);
  if (band) prism(ctx, f, x - 0.012, b0, w + 0.024, b1 - b0, z, h + 0.6, BAND, { top: "#F6D96A", outline: "#8A6A14", edges: false });
  else part(b0, b1);
  part(b1, y + dd);
  for (let k = 2; k < h; k += 2) {
    line(ctx, P(f, x + 0.03, y + dd, z + k), P(f, x + w - 0.01, y + dd, z + k), "#B6E6AA");
    line(ctx, P(f, x + w, y + 0.03, z + k), P(f, x + w, b0 - 0.01, z + k), "#8CC882");
    line(ctx, P(f, x + w, b1 + 0.02, z + k), P(f, x + w, y + dd - 0.01, z + k), "#8CC882");
  }
  const [cx, cy] = P(f, x + w / 2, (b1 + y + dd) / 2, z + h);
  px(ctx, cx - 1, cy - 1, 3, 1, BILL);
}

function deskWriting(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, motion } = d;
  const t = Math.max(0, d.t);
  const { x, y } = p;
  const st = d.seatState.get(p.id);
  const kind = st ? SCREEN_FOR[st] : "off";
  const counting = st === "trabajando" && motion;
  const v = (Math.abs(p.x * 7 + p.y * 3) + Number(p.id.replace(/\D/g, "") || 0)) % 6;
  shadowOn(ctx, f, x + 1, y + 0.5, 1.05, 0.5, 0.12);
  for (const [lx, ly] of [[0.07, 0.1], [1.87, 0.1], [0.07, 0.82], [1.87, 0.82]]) prism(ctx, f, x + lx, y + ly, 0.06, 0.06, 0, 17, DARK, { edges: false });
  prism(ctx, f, x + 0.03, y + 0.06, 1.94, 0.88, 17, 2, v % 2 ? "#E9D3B4" : WHITE);

  const lap = "#C9CDD2";
  prism(ctx, f, x + 0.12, y + 0.42, 0.76, 0.42, 19, 1, lap, { edges: false });
  fillPoly(ctx, [P(f, x + 0.18, y + 0.47, 20), P(f, x + 0.82, y + 0.47, 20), P(f, x + 0.82, y + 0.63, 20), P(f, x + 0.18, y + 0.63, 20)], "#8E939B");
  fillPoly(ctx, [P(f, x + 0.39, y + 0.68, 20), P(f, x + 0.61, y + 0.68, 20), P(f, x + 0.61, y + 0.8, 20), P(f, x + 0.39, y + 0.8, 20)], "#DDE0E4");
  prism(ctx, f, x + 0.12, y + 0.37, 0.76, 0.05, 20, 15, shade(lap, -0.15));
  faceX(d, `lap-${p.id}`, x + 0.15, x + 0.85, y + 0.42, 34, 21, (c, w, h) => (kind === "code" ? adsArt(c, w, h, t, motion) : screenArt(c, w, h, kind, t, motion)));

  const n = counting ? Math.floor(t * 4) % 1000 : 470;
  const fill = Math.floor((n % 100) / 34);
  const cx0 = x + 1.03, cy0 = y + 0.14, cw = 0.58, cd = 0.5, top = 33;
  prism(ctx, f, cx0, cy0, cw, cd, 19, top - 19, "#2E3038", { top: "#474A55" });
  prism(ctx, f, cx0 + 0.04, cy0 + 0.02, cw - 0.08, 0.06, top, 6, "#3A3D47");
  moneyStack(ctx, f, cx0 + 0.09, cy0 + 0.1, cw - 0.18, 0.26, top, counting ? 4 - fill : 3, false);
  faceX(d, `cnt-${p.id}`, cx0, cx0 + cw, cy0 + cd, top, 19, (c, w, h) => {
    const r = (xx: number, yy: number, ww: number, hh: number, col: string) => { c.fillStyle = col; c.fillRect(xx, yy, ww, hh); };
    r(0, 0, w, h, "#2E3038"); r(0, 0, w, 1, "#4E515C");
    r(1, 1, w - 2, 7, "#08090C");
    const pocket = h - 6;
    r(1, pocket, w - 2, 5, "#121318"); r(1, pocket - 1, w - 2, 1, "#5A5D68");
    const rows = 1 + fill;
    for (let i = 0; i < rows; i++) r(2, pocket + 4 - i, w - 4, 1, i % 2 ? BILL : BILL_L);
    if (counting) {
      const k = (t * 4) % 1;
      r(3, pocket + Math.min(3 - rows + 1, Math.floor(k * (5 - rows))), w - 6, 1, "#E4FAD8");
    }
  });
  if (st) {
    const [sx, sy] = P(f, cx0, cy0 + cd, top);
    const digits = String(n).padStart(3, "0");
    for (let k = 0; k < 3; k++) {
      const g = DIGITS[Number(digits[k])], u = 2 + k * 4;
      for (let i = 0; i < 15; i++) if (g[i] === "1") px(ctx, Math.round(sx) + u + (i % 3), Math.round(sy) + u / 2 + 2 + Math.floor(i / 3), 1, 1, st === "trabajando" ? "#FFE135" : "#8A7A2A");
    }
  }
  prism(ctx, f, cx0 + 0.05, cy0 + cd, cw - 0.1, 0.08, 19, 1, "#1E1F24", { edges: false });

  moneyStack(ctx, f, x + 1.68, y + 0.46, 0.24, 0.4, 19, 4);
  moneyStack(ctx, f, x + 1.7, y + 0.44, 0.24, 0.4, 23, 4);
}


const deskOn = (d: DrawCtx, p: LayoutPiece) => d.seatState.get(p.id) === "trabajando" && d.motion && d.busy.has(p.id);

function mechKeyboard(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t } = d;
  const { x, y } = p;
  const on = deskOn(d, p);
  prism(ctx, f, x + 0.2, y + 0.55, 0.6, 0.22, 19, 2, "#22222A", { top: "#2E2E38" });
  const lit = ["#FF5FC8", "#8E44FF", "#68E8FA", "#B8F23A"];
  const wave = on ? Math.floor(t * 6) : -9;
  for (let row = 0; row < 3; row++) for (let col = 0; col < 8; col++) {
    const [kx, ky] = P(f, x + 0.25 + col * 0.068, y + 0.6 + row * 0.055, 21);
    const glow = on && (col + row + wave) % 8 === 0;
    px(ctx, kx, ky, 1, 1, glow ? lit[(col + wave) & 3] : (row === 0 && col === 0) || (row === 2 && col > 2 && col < 6) ? "#FF5FC8" : "#4A4A58");
  }
}

function letterTray(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const { x, y } = p;
  for (const [z, n] of [[19, 3], [24, 2]] as const) {
    prism(ctx, f, x + 1.78, y + 0.5, 0.19, 0.36, z, 1, "#2A2A30", { edges: false });
    for (let i = 0; i < n; i++) prism(ctx, f, x + 1.8, y + 0.53 + i * 0.02, 0.15, 0.3, z + 1 + i, 1, "#F4F1EA", { top: i === n - 1 ? "#FFFFFF" : "#ECE8DF", outline: "#9A958C", edges: false });
    const [ex, ey] = P(f, x + 1.87, y + 0.66, z + 1 + n);
    px(ctx, ex - 1, ey, 3, 1, "#B8F23A");
    prism(ctx, f, x + 1.78, y + 0.84, 0.19, 0.02, z, 5, "#2A2A30", { edges: false });
  }
  for (const [lx, ly] of [[1.79, 0.52], [1.95, 0.52]]) prism(ctx, f, x + lx, y + ly, 0.02, 0.02, 20, 5, "#55555F", { edges: false, outline: null });
}

function postIts(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const { x, y } = p;
  const note = (lx: number, z: number, col: string) => {
    const [nx, ny] = P(f, x + lx, y + 0.25, z);
    px(ctx, nx - 1, ny - 1, 5, 5, "#1A1520");
    px(ctx, nx, ny, 3, 3, col);
    px(ctx, nx, ny + 1, 2, 1, shade(col, -0.3));
  };
  note(0.12, 43, "#FFE135");
  note(0.82, 44, ACCENT_PINK_L);
  note(0.88, 34, "#68E8FA");
  prism(ctx, f, x + 0.84, y + 0.66, 0.12, 0.12, 19, 1, "#FFE135", { top: "#FFF08A", edges: false });
  const [wx, wy] = P(f, x + 0.9, y + 0.72, 20);
  px(ctx, wx - 1, wy, 3, 1, "#8A7A2A");
}

function graphicsTablet(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, t } = d;
  const { x, y } = p;
  const on = deskOn(d, p);
  prism(ctx, f, x + 1.02, y + 0.5, 0.5, 0.32, 19, 1, "#1C1C22", { top: "#24242C", edges: false });
  fillPoly(ctx, [P(f, x + 1.1, y + 0.55, 20), P(f, x + 1.44, y + 0.55, 20), P(f, x + 1.44, y + 0.77, 20), P(f, x + 1.1, y + 0.77, 20)], "#30303A");
  const k = on ? (Math.sin(t * 2.3) + 1) / 2 : 0.4;
  const [tx, ty] = P(f, x + 1.14 + k * 0.26, y + 0.6 + Math.abs(Math.cos(t * 1.7)) * (on ? 0.12 : 0) + 0.04, 20);
  line(ctx, [tx, ty], [tx + 5, ty - 6], "#C9CDD2");
  px(ctx, tx, ty, 1, 1, "#2F6BFF");
  const sw = ["#E2365B", "#FFE135", "#2F6BFF", "#B8F23A"];
  sw.forEach((c, i) => prism(ctx, f, x + 1.56 + i * 0.012, y + 0.82 - i * 0.05, 0.12, 0.04, 19 + i * 0.4, 1, c, { edges: false }));
}

function printedChart(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const { x, y } = p;
  fillPoly(ctx, [P(f, x + 1.05, y + 0.74, 19.2), P(f, x + 1.42, y + 0.74, 19.2), P(f, x + 1.42, y + 0.94, 19.2), P(f, x + 1.05, y + 0.94, 19.2)], "#FFFFFF");
  line(ctx, P(f, x + 1.05, y + 0.94, 19.2), P(f, x + 1.42, y + 0.94, 19.2), "#B9C0CC");
  for (let i = 0; i < 4; i++) {
    const [bx, by] = P(f, x + 1.1 + i * 0.08, y + 0.88, 19.2);
    px(ctx, bx, by - 1 - i * 2, 2, 2 + i * 2, i === 3 ? "#FFE135" : "#1F9D55");
  }
  const [ax, ay] = P(f, x + 1.1, y + 0.8, 19.2);
  line(ctx, [ax, ay], [ax + 9, ay - 6], "#C8102E");
  px(ctx, ax + 8, ay - 7, 2, 2, "#C8102E");
}

function phoneTripod(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f } = d;
  const { x, y } = p;
  for (const [lx, ly] of [[1.74, 0.6], [1.9, 0.6], [1.82, 0.78]]) prism(ctx, f, x + lx, y + ly, 0.03, 0.03, 19, 6, "#2A2A30", { edges: false, outline: null });
  prism(ctx, f, x + 1.8, y + 0.64, 0.06, 0.06, 19, 12, "#3A3A44", { edges: false, outline: null });
  prism(ctx, f, x + 1.72, y + 0.62, 0.22, 0.03, 31, 14, "#16161C", { top: "#2C2C36", outline: "#0B0B0F", edges: false });
  const [sx, sy] = P(f, x + 1.83, y + 0.62, 38);
  px(ctx, sx - 2, sy - 3, 4, 6, d.seatState.get(p.id) === "trabajando" ? "#3DDC84" : "#2C2C36");
  px(ctx, sx - 1, sy - 6, 2, 1, "#55555F");
}

const DESK_EXTRA: Record<string, (d: DrawCtx, p: LayoutPiece) => void> = {
  developer: mechKeyboard,
  analyst: letterTray,
  coordinator: postIts,
  designer: graphicsTablet,
  writer: printedChart,
  social: phoneTripod,
};

function supportArt(c: C, w: number, h: number, t: number, motion: boolean, phase: string) {
  const r = (x: number, y: number, ww: number, hh: number, col: string) => { if (ww > 0 && hh > 0) { c.fillStyle = col; c.fillRect(x, y, ww, hh); } };
  r(0, 0, w, h, "#F6F7FA");
  r(0, 0, w, 2, "#68E8FA"); r(1, 0, 2, 1, "#FFFFFF");
  const list = Math.max(6, Math.floor(w * 0.32));
  r(0, 2, list, h - 2, "#E9ECF2");
  const sel = motion ? Math.floor(t / 4.5) % 4 : 0;
  for (let i = 0; i < 4; i++) {
    const yy = 3 + i * 3;
    if (yy + 2 > h) break;
    if (i === sel) r(0, yy, list, 3, "#CFF6FD");
    r(1, yy + 1, 1, 1, i === sel ? "#0E8FA8" : i === 1 ? ACCENT_PINK : "#9AA3B5");
    r(3, yy + 1, list - 5, 1, i === sel ? "#26242B" : "#9AA3B5");
  }
  const cx = list + 1, cw = w - list - 2;
  const bubbles = motion ? 1 + (Math.floor(t * 0.8) % 4) : 3;
  for (let i = 0; i < bubbles; i++) {
    const mine = i % 2 === 1;
    const bw = Math.max(3, Math.floor(cw * (0.45 + ((i * 37) % 30) / 100)));
    const yy = 3 + i * 3;
    if (yy + 2 > h - 3) break;
    r(mine ? cx + cw - bw : cx, yy, bw, 2, mine ? "#68E8FA" : "#DDE1E8");
  }
  r(cx, h - 3, cw, 2, "#FFFFFF"); r(cx, h - 3, cw, 1, "#D5DAE3");
  if (phase === "teclear" && motion) r(cx + 1 + (Math.floor(t * 6) % Math.max(1, cw - 2)), h - 2, 1, 1, "#26242B");
  if (phase !== "teclear" && motion && Math.floor(t * 2) % 2 === 0) r(w - 3, 0, 2, 2, "#FF4433");
}

function headsetOnDesk(ctx: C, f: Frame, x: number, y: number) {
  const [hx, hy] = P(f, x, y, 19);
  px(ctx, hx - 5, hy - 4, 11, 1, "#1A1520"); px(ctx, hx - 4, hy - 4, 9, 1, "#2A2A33");
  px(ctx, hx - 6, hy - 3, 1, 3, "#2A2A33"); px(ctx, hx + 6, hy - 3, 1, 3, "#2A2A33");
  px(ctx, hx - 8, hy - 1, 4, 3, "#1A1520"); px(ctx, hx - 7, hy - 1, 2, 2, "#2A2A33"); px(ctx, hx - 7, hy, 1, 1, ACCENT_PINK);
  px(ctx, hx + 5, hy - 1, 4, 3, "#1A1520"); px(ctx, hx + 6, hy - 1, 2, 2, "#2A2A33"); px(ctx, hx + 7, hy, 1, 1, ACCENT_PINK);
  line(ctx, [hx - 6, hy + 2], [hx - 2, hy + 4], "#2A2A33");
  px(ctx, hx - 2, hy + 3, 2, 2, "#111116");
}

function deskSpecial(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, motion } = d;
  const t = Math.max(0, d.t);
  const { x, y } = p;
  const st = d.seatState.get(p.id);
  const kind = st ? SCREEN_FOR[st] : "off";
  const seated = d.busy.has(p.id);
  const working = st === "trabajando" && seated;
  const phase = working && motion ? deskPhase(t) : "teclear";
  shadowOn(ctx, f, x + 1, y + 0.5, 1.05, 0.5, 0.12);
  for (const [lx, ly] of [[0.07, 0.1], [1.87, 0.1], [0.07, 0.82], [1.87, 0.82]]) prism(ctx, f, x + lx, y + ly, 0.06, 0.06, 0, 17, DARK, { edges: false });
  prism(ctx, f, x + 0.03, y + 0.06, 1.94, 0.88, 17, 2, WHITE);

  prism(ctx, f, x + 0.34, y + 0.18, 0.32, 0.2, 19, 1, "#E4E6EA", { edges: false });
  prism(ctx, f, x + 0.47, y + 0.2, 0.06, 0.05, 20, 8, "#BFC3C9", { edges: false });
  prism(ctx, f, x + 0.04, y + 0.16, 0.92, 0.07, 28, 17, "#BFC3C9");
  faceX(d, `desk-${p.id}`, x + 0.07, x + 0.93, y + 0.23, 44, 30, (c, w, h) => (kind === "code" ? supportArt(c, w, h, t, motion && working, phase) : screenArt(c, w, h, kind, t, motion)));

  prism(ctx, f, x + 0.2, y + 0.58, 0.6, 0.17, 19, 1, "#ECECEE", { edges: false });
  const typingNow = working && motion && phase === "teclear";
  if (typingNow) {
    const [kx, ky] = P(f, x + 0.26 + ((Math.floor(t * 7) * 0.13) % 0.46), y + 0.64, 20);
    px(ctx, kx, ky, 2, 1, "#68E8FA");
  }
  prism(ctx, f, x + 0.86, y + 0.62, 0.08, 0.12, 19, 1, "#ECECEE", { edges: false });

  const page = (x0: number, x1: number) => fillPoly(ctx, [P(f, x + x0, y + 0.46, 19.2), P(f, x + x1, y + 0.46, 19.2), P(f, x + x1, y + 0.84, 19.2), P(f, x + x0, y + 0.84, 19.2)], "#FFFDF6");
  prism(ctx, f, x + 1.0, y + 0.45, 0.52, 0.4, 19, 0.6, "#C94F86", { edges: false });
  page(1.02, 1.255); page(1.265, 1.5);
  line(ctx, P(f, x + 1.26, y + 0.46, 19.4), P(f, x + 1.26, y + 0.84, 19.4), "#D8D2C2");
  for (let i = 0; i < 4; i++) {
    const yy = y + 0.53 + i * 0.075;
    line(ctx, P(f, x + 1.05, yy, 19.3), P(f, x + 1.23 - (i % 2) * 0.05, yy, 19.3), i === 0 ? "#2F6BFF" : "#9AB0D6");
    if (i < 3) line(ctx, P(f, x + 1.29, yy, 19.3), P(f, x + 1.46 - (i === 1 ? 0.06 : 0), yy, 19.3), "#9AB0D6");
  }
  line(ctx, P(f, x + 1.42, y + 0.5, 20), P(f, x + 1.52, y + 0.78, 20), "#2A2A33");
  px(ctx, ...P(f, x + 1.52, y + 0.78, 20), 1, 1, ACCENT_PINK);

  const calling = working && phase === "llamar";
  if (!calling) {
    prism(ctx, f, x + 1.6, y + 0.52, 0.16, 0.28, 19, 1, ACCENT_PINK, { top: ACCENT_PINK, outline: ACCENT_PINK_D, edges: false });
    const [cx, cy] = P(f, x + 1.63, y + 0.56, 20);
    px(ctx, cx, cy, 1, 1, "#1B1B22");
    const ring = working && motion && phase === "hablar" && (t % 18) > 3.6 && (t % 18) < 5;
    if (ring && Math.floor(t * 8) % 2 === 0) { const [rx, ry] = P(f, x + 1.68, y + 0.66, 21); px(ctx, rx - 4, ry - 3, 1, 2, ACCENT_PINK_L); px(ctx, rx + 4, ry - 3, 1, 2, ACCENT_PINK_L); }
  } else {
    fillPoly(ctx, [P(f, x + 1.6, y + 0.52, 19.1), P(f, x + 1.76, y + 0.52, 19.1), P(f, x + 1.76, y + 0.8, 19.1), P(f, x + 1.6, y + 0.8, 19.1)], "#E9E5DC");
  }

  cyl(ctx, f, x + 1.84, y + 0.24, 0.07, 19, 5, ACCENT_PINK, ACCENT_PINK_L);
  if (working && motion) for (let k = 0; k < 2; k++) {
    const ph = (t * 0.6 + k / 2) % 1;
    const [sx, sy] = P(f, x + 1.84, y + 0.24, 26);
    px(ctx, sx + (k % 2), sy - Math.floor(ph * 7), 1, 1, "#E6E6EA", 0.6 - ph * 0.5);
  }

  if (!working) headsetOnDesk(ctx, f, x + 1.3, y + 0.28);
}

export const EDIT_CLIPS = ["#2F6BFF", "#FF5FC8", "#B8F23A", "#FF6A1A", "#68E8FA"];

export function editPlayhead(t: number, span: number, running: boolean): number {
  return running ? Math.floor((t * 3) % span) : Math.floor(span * 0.42);
}

export function editArt(c: C, w: number, h: number, t: number, running: boolean) {
  const r = (x: number, y: number, ww: number, hh: number, col: string) => { if (ww > 0 && hh > 0) { c.fillStyle = col; c.fillRect(x, y, ww, hh); } };
  r(0, 0, w, h, "#121319");
  r(0, 0, w, 1, "#2A2C36");
  const pw = Math.max(8, Math.floor(w * 0.42)), ph = Math.max(4, Math.floor(h * 0.45));
  const scene = running ? Math.floor(t / 2.2) % 3 : 1;
  const skies = ["#F2A65A", "#5B8DEF", "#C94F86"];
  r(1, 2, pw, ph, skies[scene]);
  r(1, 2 + Math.floor(ph * 0.6), pw, ph - Math.floor(ph * 0.6), "#2B2238");
  r(1 + Math.floor(pw * 0.55), 2 + Math.floor(ph * 0.25), 2, ph - Math.floor(ph * 0.25), "#0E0E12");
  r(1 + Math.floor(pw * 0.55) - 1, 2 + Math.floor(ph * 0.4), 4, 1, "#0E0E12");
  r(1 + Math.floor(pw * 0.2), 2 + Math.floor(ph * 0.15), 2, 2, "#FFE135");
  const bx = pw + 3, bw = w - bx - 5;
  for (let i = 0; i < 4; i++) r(bx + (i % 2) * Math.ceil(bw / 2), 2 + Math.floor(i / 2) * 3, Math.max(1, Math.floor(bw / 2) - 1), 2, EDIT_CLIPS[(i + scene) % EDIT_CLIPS.length]);
  for (let k = 0; k < 2; k++) {
    const lvl = running ? 1 + Math.floor(Math.abs(Math.sin(t * (7 + k * 3) + k)) * (ph - 1)) : 2;
    r(w - 4 + k * 2, 2, 1, ph, "#20222B");
    r(w - 4 + k * 2, 2 + ph - lvl, 1, lvl, lvl > ph - 2 ? "#FF4433" : lvl > ph / 2 ? "#FFE135" : "#3ECF8E");
  }
  const ty = ph + 3, rows = Math.max(3, h - ty - 1), span = w - 2;
  r(0, ty - 1, w, 1, "#2A2C36");
  const tracks = Math.min(4, rows);
  for (let k = 0; k < tracks; k++) {
    const yy = ty + k * Math.max(1, Math.floor(rows / tracks));
    if (k < 2) {
      let x = 1 + k * 2;
      let i = k;
      while (x < w - 1) {
        const len = 3 + ((i * 5 + k * 3) % 6);
        r(x, yy, Math.min(len, w - 1 - x), 1, EDIT_CLIPS[i % EDIT_CLIPS.length]);
        x += len + 1; i++;
      }
    } else {
      for (let x = 1; x < w - 1; x++) if (Math.abs(Math.sin(x * 1.7 + k)) > 0.35) r(x, yy, 1, 1, "#3ECF8E");
    }
  }
  const head = 1 + editPlayhead(t, span, running);
  r(head, ty - 2, 1, h - ty + 2, "#FF4433");
  r(head - 1, ty - 2, 3, 1, "#FF4433");
}

function oscar(ctx: C, f: Frame, x: number, y: number) {
  const [sx, sy] = P(f, x, y, 19);
  const G = "#E8C24A", GL = "#FFE58A", GD = "#A8841E";
  px(ctx, sx - 3, sy - 3, 7, 4, "#1A1520"); px(ctx, sx - 2, sy - 3, 5, 3, "#26242B"); px(ctx, sx - 2, sy - 3, 5, 1, "#3A3A44");
  px(ctx, sx - 2, sy - 13, 5, 11, "#1A1520");
  px(ctx, sx - 1, sy - 12, 3, 9, G); px(ctx, sx - 1, sy - 12, 1, 9, GL); px(ctx, sx + 1, sy - 9, 1, 6, GD);
  px(ctx, sx - 1, sy - 15, 3, 3, "#1A1520"); px(ctx, sx, sy - 14, 1, 2, G);
}

function headphonesOnDesk(ctx: C, f: Frame, x: number, y: number) {
  const [hx, hy] = P(f, x, y, 19);
  px(ctx, hx - 5, hy - 4, 11, 1, "#1A1520"); px(ctx, hx - 4, hy - 4, 9, 1, "#3A3A44");
  px(ctx, hx - 6, hy - 3, 1, 3, "#3A3A44"); px(ctx, hx + 6, hy - 3, 1, 3, "#3A3A44");
  px(ctx, hx - 8, hy - 1, 4, 3, "#1A1520"); px(ctx, hx - 7, hy - 1, 2, 2, "#22222A"); px(ctx, hx - 7, hy, 1, 1, "#B8262E");
  px(ctx, hx + 5, hy - 1, 4, 3, "#1A1520"); px(ctx, hx + 6, hy - 1, 2, 2, "#22222A"); px(ctx, hx + 7, hy, 1, 1, "#B8262E");
}

function deskEditing(d: DrawCtx, p: LayoutPiece) {
  const { ctx, f, motion } = d;
  const t = Math.max(0, d.t);
  const { x, y } = p;
  const st = d.seatState.get(p.id);
  const kind = st ? SCREEN_FOR[st] : "off";
  const seated = d.busy.has(p.id);
  const working = st === "trabajando" && seated;
  const running = working && motion;
  shadowOn(ctx, f, x + 1, y + 0.5, 1.05, 0.5, 0.12);
  for (const [lx, ly] of [[0.07, 0.1], [1.87, 0.1], [0.07, 0.82], [1.87, 0.82]]) prism(ctx, f, x + lx, y + ly, 0.06, 0.06, 0, 17, DARK, { edges: false });
  prism(ctx, f, x + 0.03, y + 0.06, 1.94, 0.88, 17, 2, "#2E2A30", { top: "#3A353C" });

  prism(ctx, f, x + 0.52, y + 0.18, 0.36, 0.2, 19, 1, "#2A2A30", { edges: false });
  prism(ctx, f, x + 0.66, y + 0.2, 0.08, 0.05, 20, 8, "#1C1C22", { edges: false });
  prism(ctx, f, x + 0.04, y + 0.15, 1.32, 0.07, 28, 17, "#1C1C22");
  faceX(d, `edit-${p.id}`, x + 0.07, x + 1.33, y + 0.22, 44, 30, (c, w, h) => (kind === "code" ? editArt(c, w, h, t, running) : screenArt(c, w, h, kind, t, motion)));

  prism(ctx, f, x + 0.22, y + 0.58, 0.6, 0.17, 19, 1, "#22222A", { top: "#2E2E38", edges: false });
  const keys = ["#FF4433", "#2F6BFF", "#FFE135", "#B8F23A"];
  for (let i = 0; i < 4; i++) {
    const lit = running && Math.floor(t * 5) % 4 === i;
    const [kx, ky] = P(f, x + 0.3 + i * 0.12, y + 0.64, 20);
    px(ctx, kx, ky, 2, 1, lit ? "#FFFFFF" : keys[i]);
  }
  const [jx, jy] = P(f, x + 0.74, y + 0.67, 20);
  px(ctx, jx - 2, jy - 1, 4, 3, "#1A1520"); px(ctx, jx - 1, jy - 1, 2, 2, "#4A4A58");
  if (running) px(ctx, jx - 1 + (Math.floor(t * 4) % 2), jy - 1, 1, 1, "#C9CDD2");
  prism(ctx, f, x + 0.9, y + 0.62, 0.08, 0.12, 19, 1, "#3A3A44", { edges: false });

  prism(ctx, f, x + 1.44, y + 0.18, 0.18, 0.18, 19, 9, "#22222A", { top: "#2E2E38" });
  const [sx, sy] = P(f, x + 1.53, y + 0.36, 24);
  px(ctx, sx - 1, sy - 2, 3, 3, "#0E0E12"); px(ctx, sx, sy - 1, 1, 1, running && Math.floor(t * 8) % 2 ? "#55556A" : "#3A3A44");

  if (!working) headphonesOnDesk(ctx, f, x + 1.2, y + 0.62);
  oscar(ctx, f, x + 1.82, y + 0.32);
  prism(ctx, f, x + 1.6, y + 0.62, 0.32, 0.22, 19, 2, "#1E1E24", { top: "#2A2A32", edges: false });
  prism(ctx, f, x + 1.6, y + 0.6, 0.32, 0.05, 21, 4, "#1E1E24", { edges: false });
  for (let i = 0; i < 4; i++) { const [cx, cy] = P(f, x + 1.63 + i * 0.075, y + 0.65, 23); px(ctx, cx, cy, 2, 1, "#F4F1EA"); }
  for (let i = 0; i < 2; i++) { const [lx, ly] = P(f, x + 1.66, y + 0.72 + i * 0.06, 21.2); px(ctx, lx, ly, 4, 1, "#C9CDD2"); }
}

function benchPress(d: DrawCtx, p: LayoutPiece) {
  const { ctx } = d;
  const f = localFrame(d.f, p.x, p.y);
  drawBenchBase(ctx, f);
  drawUpright(ctx, f, -1);
  const free = !d.busy.has(p.id);
  if (free) drawBarbell(ctx, f, RACK_BAR_LX, RACK_Z, ["back", "middle"]);
  drawUpright(ctx, f, 1);
  if (free) drawBarbell(ctx, f, RACK_BAR_LX, RACK_Z, ["front"]);
}

export const DRAW: Record<string, (d: DrawCtx, p: LayoutPiece) => void> = {
  desk, sofa, puff, tv, "coffee-table": coffeeTable, rug, "f1-cockpit": f1, "domino-table": domino, "kitchen-counter": kitchenCounter,
  "kitchen-island": island, "studio-desk": studioDesk, speaker, "keyboard-stand": keyboardStand, "mic-stand": micStand, motorbike, plant, "floor-lamp": lamp, dog,
  "bench-press": benchPress,
};

export const FRONT: Record<string, (d: DrawCtx, p: LayoutPiece) => void> = { sofa: sofaFront, "f1-cockpit": f1Front };

export const HEIGHT: Record<string, number> = {
  desk: 44, sofa: 24, puff: 12, tv: 30, "coffee-table": 10, rug: 0, "f1-cockpit": 48, "domino-table": 36, "kitchen-counter": 64, "kitchen-island": 24,
  "studio-desk": 46, speaker: 34, "keyboard-stand": 20, "mic-stand": 52, motorbike: 36, plant: 56, "floor-lamp": 76, dog: 26, "bench-press": 50,
};

export type ChairKind = "office" | "wood" | "stool";
export interface ChairSpec { id: string; pieceId: string; x: number; y: number; facing: 0 | 1 | 2 | 3; kind: ChairKind }

export function chairsOf(p: LayoutPiece): ChairSpec[] {
  if (p.type === "desk") return [{ id: `${p.id}-silla`, pieceId: p.id, x: p.x, y: p.y + 1, facing: 3, kind: "office" }];
  if (p.type === "studio-desk") return [{ id: `${p.id}-silla`, pieceId: p.id, x: p.x + 1, y: p.y + 1, facing: 2, kind: "office" }];
  if (p.type === "domino-table") return ([[-1, 0, 0], [2, 1, 2], [1, -1, 1], [0, 2, 3]] as [number, number, 0 | 1 | 2 | 3][]).map(([dx, dy, fc], i) => ({ id: `${p.id}-silla-${i}`, pieceId: p.id, x: p.x + dx, y: p.y + dy, facing: fc, kind: "wood" }));
  return [];
}

const backAt = (ch: ChairSpec, inset: number, thick: number, len: number): [number, number, number, number] => {
  const cx = ch.x + 0.5, cy = ch.y + 0.5;
  if (ch.facing === 3) return [cx - len / 2, cy + inset, len, thick];
  if (ch.facing === 1) return [cx - len / 2, cy - inset - thick, len, thick];
  if (ch.facing === 2) return [cx + inset, cy - len / 2, thick, len];
  return [cx - inset - thick, cy - len / 2, thick, len];
};

export const chairBackInFront = (ch: ChairSpec) => ch.facing === 3 || ch.facing === 2;

export function drawChair(d: DrawCtx, ch: ChairSpec, part: "base" | "back") {
  const { ctx, f } = d;
  const cx = ch.x + 0.5, cy = ch.y + 0.5;
  if (ch.kind === "office") {
    if (part === "base") {
      shadowOn(ctx, f, cx, cy, 0.32, 0.32, 0.16);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        const end = P(f, cx + Math.cos(a) * 0.3, cy + Math.sin(a) * 0.3, 1);
        line(ctx, P(f, cx, cy, 2), end, "#1E1E24");
        px(ctx, end[0] - 1, end[1], 2, 2, "#111114");
      }
      prism(ctx, f, cx - 0.03, cy - 0.03, 0.06, 0.06, 2, 7, "#3A3A42", { edges: false });
      prism(ctx, f, cx - 0.26, cy - 0.26, 0.52, 0.52, 9, 3, "#34313C");
    }
    const [bx, by, bw, bd] = backAt(ch, 0.2, 0.08, 0.48);
    if ((part === "back") === chairBackInFront(ch)) prism(ctx, f, bx, by, bw, bd, 12, 11, "#34313C");
    return;
  }
  if (ch.kind === "stool") {
    if (part === "base") {
      shadowOn(ctx, f, cx, cy, 0.25, 0.25, 0.16);
      for (const [dx, dy] of [[0.15, 0.15], [-0.15, 0.15], [0.15, -0.15], [-0.15, -0.15]]) line(ctx, P(f, cx + dx, cy + dy, 0), P(f, cx + dx * 0.5, cy + dy * 0.5, 9), "#1E1E24");
      cyl(ctx, f, cx, cy, 0.2, 9, 2, "#2A2A30", "#3B3843");
    }
    return;
  }
  if (part === "base") {
    shadowOn(ctx, f, cx, cy, 0.28, 0.28, 0.16);
    for (const [dx, dy] of [[0.17, 0.17], [-0.17, 0.17], [0.17, -0.17], [-0.17, -0.17]]) prism(ctx, f, cx + dx - 0.03, cy + dy - 0.03, 0.06, 0.06, 0, 9, "#5A3620", { edges: false });
    prism(ctx, f, cx - 0.22, cy - 0.22, 0.44, 0.44, 9, 2, "#7A4A2A");
  }
  const [bx, by, bw, bd] = backAt(ch, 0.17, 0.06, 0.44);
  if ((part === "back") === chairBackInFront(ch)) prism(ctx, f, bx, by, bw, bd, 11, 12, "#6A3E22");
}

export interface Win { wall: "x" | "y"; a0: number; a1: number }

export function windowsOf(layout: RoomLayout): Win[] {
  const out: Win[] = [];
  const tvp = layout.pieces.find((p) => p.type === "tv" && p.y === 0);
  if (tvp) {
    const [fw] = footprint(tvp);
    if (tvp.x - 0.4 > 0.8) out.push({ wall: "y", a0: 0.2, a1: tvp.x - 0.4 });
    if (tvp.x + fw + 0.6 < layout.width - 0.8) out.push({ wall: "y", a0: tvp.x + fw + 0.6, a1: layout.width });
  } else out.push({ wall: "y", a0: 0.2, a1: layout.width });
  const solid = layout.pieces.filter((p) => p.x === 0 && (p.type === "kitchen-counter" || p.type === "studio-desk")).map((p) => [p.y - 0.2, p.y + footprint(p)[1] + 0.2] as [number, number]).sort((m, n) => m[0] - n[0]);
  let cur = 0.2;
  for (const [s0, s1] of solid) { if (s0 - cur > 1.2) out.push({ wall: "x", a0: cur, a1: s0 }); cur = Math.max(cur, s1); }
  if (layout.depth - cur > 1.2) out.push({ wall: "x", a0: cur, a1: layout.depth });
  return out;
}

const winPt = (f: Frame, w: Win, a: number, z: number) => (w.wall === "y" ? P(f, a, 0, z) : P(f, 0, a, z));

const WT = 0.25;
const WIN_LOW = 8, WIN_HIGH = WALL_H - 10;

export function drawStatic(ctx: C, f: Frame, layout: RoomLayout) {
  const w = layout.width, d = layout.depth, H = WALL_H;
  const out = (pts: Pt[], col: string) => { for (let i = 0; i < pts.length; i++) line(ctx, pts[i], pts[(i + 1) % pts.length], col); };
  const slabL: Pt[] = [P(f, -WT, d), P(f, w, d), P(f, w, d, -SLAB), P(f, -WT, d, -SLAB)];
  const slabR: Pt[] = [P(f, w, -WT), P(f, w, d), P(f, w, d, -SLAB), P(f, w, -WT, -SLAB)];
  fillPoly(ctx, slabL, "#4A3326"); fillPoly(ctx, slabR, "#36251C");
  line(ctx, P(f, -WT, d, -1), P(f, w, d, -1), "#6B4A33");
  out(slabL, "#120E10"); out(slabR, "#120E10");

  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
    const k = hash(i * 31 + j * 17);
    const col = (i + j) % 2 ? (k > 0.5 ? "#EFE8DC" : "#ECE4D6") : (k > 0.5 ? "#F5F0E6" : "#F2ECE1");
    fillPoly(ctx, [P(f, i, j), P(f, i + 1, j), P(f, i + 1, j + 1), P(f, i, j + 1)], col);
    if (k > 0.55) {
      const v0 = hash(i * 7 + j * 13), v1 = hash(i * 11 + j * 3);
      line(ctx, P(f, i + 0.1 + v0 * 0.3, j + 0.2), P(f, i + 0.6 + v1 * 0.3, j + 0.8), "#E0D6C6");
    }
    const [hx, hy] = P(f, i + 0.25, j + 0.25);
    px(ctx, hx, hy, 3, 1, "#FBF8F2");
  }
  for (let i = 0; i <= w; i++) line(ctx, P(f, i, 0), P(f, i, d), "#D9CEBC");
  for (let j = 0; j <= d; j++) line(ctx, P(f, 0, j), P(f, w, j), "#D9CEBC");
  const wallL: Pt[] = [P(f, 0, 0, 0), P(f, 0, d, 0), P(f, 0, d, H), P(f, 0, 0, H)];
  const wallR: Pt[] = [P(f, 0, 0, 0), P(f, w, 0, 0), P(f, w, 0, H), P(f, 0, 0, H)];
  fillPoly(ctx, wallL, "#ECE8E1");
  fillPoly(ctx, wallR, "#F7F4EE");
  fillPoly(ctx, [P(f, 0, 0, 0), P(f, 0, d, 0), P(f, 0, d, 5), P(f, 0, 0, 5)], "#DCD5C9");
  fillPoly(ctx, [P(f, 0, 0, 0), P(f, w, 0, 0), P(f, w, 0, 5), P(f, 0, 0, 5)], "#E6E0D5");
  line(ctx, P(f, 0, 0, 5), P(f, 0, d, 5), "#C9C0B1"); line(ctx, P(f, 0, 0, 5), P(f, w, 0, 5), "#D3CABB");
  line(ctx, P(f, 0, 0, 0), P(f, 0, 0, H), "#D8D1C5");
  line(ctx, P(f, 0, 0, H - 4), P(f, 0, d, H - 4), "#DFD9CF"); line(ctx, P(f, 0, 0, H - 4), P(f, w, 0, H - 4), "#E8E3DA");

  const kitchen = layout.pieces.find((p) => p.type === "kitchen-counter" && p.x === 0);
  if (kitchen) {
    const y0 = kitchen.y;
    leftArt(ctx, f, y0, y0 + 3, H - 14, H - 44, (c, ww, hh) => {
      c.fillStyle = "#F4F1EB"; c.fillRect(0, 0, ww, hh);
      c.fillStyle = "#CFC7BA";
      for (let i = 0; i <= 3; i++) c.fillRect(Math.round((i * ww) / 3), 0, 1, hh);
      c.fillRect(0, hh - 1, ww, 1);
      c.fillStyle = "#B8A27E";
      for (let i = 0; i < 3; i++) c.fillRect(Math.round(((i + 0.5) * ww) / 3) - 2, hh - 5, 4, 1);
    });
    leftArt(ctx, f, y0, y0 + 3, 44, 24, (c, ww, hh) => {
      c.fillStyle = "#EEF1F2"; c.fillRect(0, 0, ww, hh);
      c.fillStyle = "#CBD3D6";
      for (let yy = 0; yy < hh; yy += 4) { c.fillRect(0, yy, ww, 1); for (let xx = (yy / 4) % 2 ? 4 : 0; xx < ww; xx += 8) c.fillRect(xx, yy, 1, 4); }
    });
    leftArt(ctx, f, y0 + 2.1, y0 + 2.9, H - 44, H - 58, (c, ww, hh) => { c.fillStyle = "#C9CED3"; c.fillRect(0, 0, ww, hh); c.fillStyle = "#9CA2AA"; c.fillRect(0, hh - 2, ww, 2); });
  }
  const studio = layout.pieces.find((p) => p.type === "studio-desk" && p.x === 0);
  if (studio) {
    leftArt(ctx, f, studio.y - 0.2, studio.y + 3.2, H - 14, 30, (c, ww, hh) => {
      for (let j = 0; j < hh; j += 10) for (let i = 0; i < ww; i += 10) {
        c.fillStyle = "#2E2C34"; c.fillRect(i, j, 9, 9);
        c.fillStyle = (i / 10 + j / 10) % 2 ? "#3A3843" : "#34323C";
        for (let s = 0; s < 9; s += 2) c.fillRect(i + ((i / 10 + j / 10) % 2 ? s : 0), j + ((i / 10 + j / 10) % 2 ? 0 : s), (i / 10 + j / 10) % 2 ? 1 : 9, (i / 10 + j / 10) % 2 ? 9 : 1);
      }
    });
    leftArt(ctx, f, studio.y - 1.6, studio.y - 0.6, H - 16, H - 48, (c, ww, hh) => {
      c.fillStyle = "#1A1420"; c.fillRect(0, 0, ww, hh);
      c.fillStyle = "#F4F1EB"; c.fillRect(1, 1, ww - 2, hh - 2);
      c.fillStyle = "#141418"; c.fillRect(3, 3, ww - 6, hh - 6);
      c.fillStyle = "#FF6A1A";
      for (let yy = 6; yy < hh - 6; yy++) { const s = Math.round(Math.abs(Math.sin(yy * 0.5)) * (ww / 2 - 6)); c.fillRect(Math.floor(ww / 2) - s, yy, s * 2 + 1, 1); }
    });
  }
  const tvp = layout.pieces.find((p) => p.type === "tv" && p.y === 0);
  if (tvp) {
    rightArt(ctx, f, tvp.x + 0.6, tvp.x + 3.4, H - 8, H - 20, (c, ww) => {
      const word = "CARLOS";
      const G: Record<string, string[]> = { C:["01111","10000","10000","10000","01111"], A:["01110","10001","11111","10001","10001"], R:["11110","10001","11110","10100","10010"], L:["10000","10000","10000","10000","11111"], S: ["01111", "10000", "01110", "00001", "11110"], O: ["01110", "10001", "10001", "10001", "01110"], V: ["10001", "10001", "01010", "01010", "00100"], G: ["01111", "10000", "10011", "10001", "01110"] };
      let xx = Math.round((ww - word.length * 12 + 2) / 2);
      for (const ch of word) {
        const g = G[ch];
        for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (g[j][i] === "1") { c.fillStyle = "rgba(255,95,200,0.35)"; c.fillRect(xx + i * 2 - 1, j * 2, 4, 4); }
        for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (g[j][i] === "1") { c.fillStyle = "#FF5FC8"; c.fillRect(xx + i * 2, 1 + j * 2, 2, 2); if (j === 0 || g[j - 1][i] !== "1") { c.fillStyle = "#FFC2EA"; c.fillRect(xx + i * 2, 1 + j * 2, 2, 1); } }
        xx += 12;
      }
    });
  }

  for (const win of windowsOf(layout)) {
    const poly: Pt[] = [winPt(f, win, win.a0 + 0.08, WIN_LOW), winPt(f, win, win.a1 - 0.08, WIN_LOW), winPt(f, win, win.a1 - 0.08, WIN_HIGH), winPt(f, win, win.a0 + 0.08, WIN_HIGH)];
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    fillPoly(ctx, poly, "#000000");
    ctx.restore();
    const frameC = "#23272F";
    const n = Math.max(1, Math.round((win.a1 - win.a0) / 1.4));
    for (let k = 0; k <= n; k++) {
      const aa = Math.min(win.a1 - 0.08, Math.max(win.a0 + 0.08, win.a0 + ((win.a1 - win.a0) * k) / n));
      const lo = winPt(f, win, aa, WIN_LOW), hi = winPt(f, win, aa, WIN_HIGH);
      px(ctx, lo[0] - 1, hi[1], 2, lo[1] - hi[1], frameC);
      px(ctx, lo[0], hi[1], 1, lo[1] - hi[1], "#4A505C");
    }
    for (const z of [WIN_LOW, WIN_HIGH]) for (const dz of [0, 1]) line(ctx, winPt(f, win, win.a0 + 0.08, z + dz), winPt(f, win, win.a1 - 0.08, z + dz), frameC);
    line(ctx, winPt(f, win, win.a0 + 0.08, WIN_LOW - 1), winPt(f, win, win.a1 - 0.08, WIN_LOW - 1), "#FFFFFF");
  }

  const capL: Pt[] = [P(f, -WT, -WT, H), P(f, 0, 0, H), P(f, 0, d, H), P(f, -WT, d, H)];
  const capR: Pt[] = [P(f, -WT, -WT, H), P(f, w, -WT, H), P(f, w, 0, H), P(f, 0, 0, H)];
  fillPoly(ctx, capL, "#CDB8A4"); fillPoly(ctx, capR, "#D8C4B0");
  const endL: Pt[] = [P(f, -WT, d, -SLAB), P(f, 0, d, -SLAB), P(f, 0, d, H), P(f, -WT, d, H)];
  const endR: Pt[] = [P(f, w, -WT, -SLAB), P(f, w, 0, -SLAB), P(f, w, 0, H), P(f, w, -WT, H)];
  fillPoly(ctx, endL, "#3A3046"); fillPoly(ctx, endR, "#2B2436");
  const sil: Pt[] = [P(f, -WT, d, -SLAB), P(f, -WT, d, H), P(f, -WT, -WT, H), P(f, w, -WT, H), P(f, w, -WT, -SLAB), P(f, w, d, -SLAB)];
  out(sil, "#0C090D");
  line(ctx, P(f, 0, d, H), P(f, 0, 0, H), "#F2E5D2"); line(ctx, P(f, 0, 0, H), P(f, w, 0, H), "#F2E5D2");
  line(ctx, P(f, 0, d, 0), P(f, w, d, 0), "#E0B07A"); line(ctx, P(f, w, d, 0), P(f, w, 0, 0), "#D9A672");
}

function leftArt(ctx: C, f: Frame, ya: number, yb: number, zTop: number, zBot: number, paint: (c: C, w: number, h: number) => void) {
  const w = Math.round((yb - ya) * HW), h = Math.round(zTop - zBot);
  const c = scratch(`la-${ya}-${yb}-${zTop}`, w, h);
  if (!c) return;
  paint(c, w, h);
  onPlane(ctx, f, c.canvas, "y", 0, yb, zTop);
}

function rightArt(ctx: C, f: Frame, xa: number, xb: number, zTop: number, zBot: number, paint: (c: C, w: number, h: number) => void) {
  const w = Math.round((xb - xa) * HW), h = Math.round(zTop - zBot);
  const c = scratch(`ra-${xa}-${xb}-${zTop}`, w, h);
  if (!c) return;
  paint(c, w, h);
  onPlane(ctx, f, c.canvas, "x", xa, 0, zTop);
}

interface Look { sky: string[]; sea: string[]; glint: string; city: [string, string, string]; lights: number; sun: string; sunCore: string; clouds: string | null; stars: boolean; floor: [string, number]; ambient: [string, number] }

const LOOK: Record<DayPhase, Look> = {
  amanecer: { sky: ["#1E2350", "#2E3166", "#4D4482", "#7A5A9A", "#B8708F", "#E68E86", "#F8AE84", "#FFD29A"], sea: ["#6A5A92", "#4A4680", "#36386E", "#2A2C5E"], glint: "rgba(255,200,150,0.75)", city: ["#2C2550", "#352C5E", "#463A78"], lights: 0.35, sun: "#FFD9A0", sunCore: "#FFF1CF", clouds: "rgba(255,190,170,0.65)", stars: false, floor: ["#FFB890", 0.08], ambient: ["#FF9A70", 0.05] },
  manana: { sky: ["#3E7FCC", "#4E8ED6", "#629EDF", "#78AFE6", "#90C0EC", "#AACFF0", "#C6DFF4", "#DDEBF6"], sea: ["#4A8CC8", "#3A7AB8", "#2E6AA6", "#245A94"], glint: "rgba(255,255,240,0.7)", city: ["#7A88A6", "#8A98B4", "#A4B0C8"], lights: 0, sun: "#FFF6D8", sunCore: "#FFFFFF", clouds: "rgba(255,255,255,0.85)", stars: false, floor: ["#FFF0C8", 0.11], ambient: ["#FFFFFF", 0] },
  mediodia: { sky: ["#2A72CC", "#3480D6", "#408EDF", "#4E9CE6", "#62AAEC", "#7CBAF0", "#9ACAF3", "#B8DAF6"], sea: ["#3C8ED0", "#2E7CC0", "#246CAE", "#1C5C9C"], glint: "rgba(255,255,255,0.8)", city: ["#8694B0", "#96A4BE", "#B0BCD2"], lights: 0, sun: "#FFFBE8", sunCore: "#FFFFFF", clouds: "rgba(255,255,255,0.9)", stars: false, floor: ["#FFF6DC", 0.13], ambient: ["#FFFFFF", 0] },
  tarde: { sky: ["#4A7EC4", "#5C8ECC", "#7AA0D0", "#9AB2D2", "#C2BFC8", "#E6C6A6", "#F4CE98", "#F8D8A6"], sea: ["#5A88C0", "#4876AE", "#3A669C", "#2E568A"], glint: "rgba(255,226,170,0.8)", city: ["#5E6A8A", "#6C7898", "#8A90A8"], lights: 0.05, sun: "#FFE4A0", sunCore: "#FFF6DA", clouds: "rgba(255,236,214,0.85)", stars: false, floor: ["#FFD8A0", 0.12], ambient: ["#FFC890", 0.03] },
  anochecer: { sky: ["#2C2058", "#3B2A6A", "#58357E", "#7E4290", "#A94F96", "#D45E8E", "#F07A7E", "#FF9A6E", "#FFBB6E", "#FFD58A"], sea: ["#5A4A8C", "#3E3A7A", "#2E3068", "#24275A"], glint: "rgba(255,213,138,0.8)", city: ["#2A1F4A", "#33275A", "#3E3170"], lights: 0.38, sun: "#FFE7A3", sunCore: "#FFF1C4", clouds: "rgba(255,192,168,0.7)", stars: false, floor: ["#FFAA70", 0.1], ambient: ["#FF8A50", 0.06] },
  noche: { sky: ["#05071A", "#080B22", "#0B102C", "#0F1636", "#141C42", "#1A234E", "#212B58"], sea: ["#141C3E", "#0F1634", "#0B112A", "#080C22"], glint: "rgba(220,230,255,0.55)", city: ["#0E1028", "#131634", "#1A1E42"], lights: 0.55, sun: "#E8EEFF", sunCore: "#FFFFFF", clouds: null, stars: true, floor: ["#9FB4FF", 0.05], ambient: ["#0A1030", 0.3] },
};

export function drawDaylightLight(ctx: C, f: Frame, layout: RoomLayout, day: Daylight) {
  const L = LOOK[day.phase];
  ctx.globalAlpha = L.floor[1];
  const shift = day.sun === null ? 1.2 : 0.4 + day.sun * 2.4;
  for (const win of windowsOf(layout)) {
    if (win.wall === "y") fillPoly(ctx, [P(f, win.a0 + 0.3, 0.05), P(f, win.a1 - 0.2, 0.05), P(f, win.a1 - 0.2 - shift + 1.2, 3.4), P(f, win.a0 + 0.3 + shift, 3.4)], L.floor[0]);
    else fillPoly(ctx, [P(f, 0.05, win.a0 + 0.3), P(f, 0.05, win.a1 - 0.2), P(f, 3.2, win.a1 - 0.2 + shift * 0.4), P(f, 3.2, win.a0 + 0.3 + shift * 0.4)], L.floor[0]);
  }
  ctx.globalAlpha = 1;
}

export function drawAmbient(ctx: C, f: Frame, layout: RoomLayout, day: Daylight) {
  const L = LOOK[day.phase];
  if (L.ambient[1] > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = L.ambient[1];
    ctx.fillStyle = L.ambient[0];
    ctx.fillRect(0, 0, f.width, f.height);
    ctx.restore();
  }
  if (day.phase === "noche" || day.phase === "anochecer") {
    ctx.save();
    ctx.beginPath();
    const fl = [P(f, 0, 0), P(f, layout.width, 0), P(f, layout.width, layout.depth), P(f, 0, layout.depth)];
    ctx.moveTo(fl[0][0], fl[0][1]);
    for (const q of fl.slice(1)) ctx.lineTo(q[0], q[1]);
    ctx.closePath();
    ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    for (const p of layout.pieces) {
      if (p.type !== "floor-lamp") continue;
      for (const [r, a] of [[2.2, 0.05], [1.4, 0.06], [0.8, 0.07]] as [number, number][]) {
        ctx.globalAlpha = day.phase === "noche" ? a : a * 0.6;
        fillPoly(ctx, ellipse(ctx, f, p.x + 0.5, p.y + 0.5, r, r, 0), "#FFB860");
      }
    }
    ctx.restore();
  }
}

export function drawView(ctx: C, f: Frame, layout: RoomLayout, t: number, motion: boolean, day: Daylight) {
  const L = LOOK[day.phase];
  for (const win of windowsOf(layout)) {
    const W = Math.round((win.a1 - win.a0) * HW), Hh = WIN_HIGH - WIN_LOW;
    const key = `view-${win.wall}-${win.a0}`;
    const c = scratch(key, W, Hh);
    const seed = win.wall === "y" ? win.a0 * 3 : 50 + win.a0 * 5;
    const showSun = win.wall === "y" && win.a1 >= layout.width - 0.5;
    if (!c) continue;
    const horizon = Math.round(Hh * 0.66);
    const SKY = L.sky;
    for (let y = 0; y < horizon; y++) {
      const k = (y / horizon) * (SKY.length - 1);
      const i = Math.floor(k), fr = k - i;
      c.fillStyle = SKY[i]; c.fillRect(0, y, W, 1);
      if (fr > 0.5 && i + 1 < SKY.length) { c.fillStyle = SKY[i + 1]; for (let x = y % 2; x < W; x += 2) c.fillRect(x, y, 1, 1); }
    }
    if (L.stars) for (let i = 0; i < 46; i++) {
      const sx = Math.floor(hash(i * 5.1) * W), sy = Math.floor(hash(i * 9.7) * (horizon - 14));
      const tw = motion ? (Math.floor(t * 1.3 + i * 0.7) % 5 === 0 ? 0.35 : 1) : 1;
      c.globalAlpha = tw * (0.5 + hash(i) * 0.5); c.fillStyle = "#FFFFFF"; c.fillRect(sx, sy, 1, 1); c.globalAlpha = 1;
    }
    const arc = (p: number) => [Math.round(W * (0.06 + p * 0.88)), Math.round(horizon - 2 - Math.sin(p * Math.PI) * (horizon - 14))] as [number, number];
    if (day.sun !== null && showSun) {
      const [sx, sy] = arc(day.sun);
      const rad = day.phase === "mediodia" || day.phase === "manana" ? 6 : 9;
      c.globalAlpha = 0.18; c.fillStyle = L.sun;
      for (let dy = -rad * 2; dy <= rad * 2; dy++) { const s = Math.round(Math.sqrt(Math.max(0, rad * rad * 4 - dy * dy))); c.fillRect(sx - s, sy + dy, s * 2 + 1, 1); }
      c.globalAlpha = 1;
      for (let dy = -rad; dy <= rad; dy++) { const s = Math.round(Math.sqrt(rad * rad - dy * dy)); if (sy + dy >= horizon) continue; c.fillStyle = Math.abs(dy) < rad * 0.5 ? L.sunCore : L.sun; c.fillRect(sx - s, sy + dy, s * 2 + 1, 1); }
    } else if (day.moon !== null && showSun) {
      const [mx, my] = arc(day.moon);
      for (let dy = -5; dy <= 5; dy++) { const s = Math.round(Math.sqrt(25 - dy * dy)); c.fillStyle = "#E8EEFF"; c.fillRect(mx - s, my + dy, s * 2 + 1, 1); }
      for (let dy = -5; dy <= 5; dy++) { const s = Math.round(Math.sqrt(25 - dy * dy)); c.fillStyle = L.sky[2]; c.fillRect(mx - s + 4, my + dy - 1, s * 2 + 1, 1); }
      c.fillStyle = "#C8D2F0"; c.fillRect(mx - 3, my - 1, 1, 1); c.fillRect(mx - 2, my + 2, 1, 1);
    }
    if (L.clouds) {
      c.fillStyle = L.clouds;
      for (let i = 0; i < 4; i++) {
        const cw = 18 + Math.floor(hash(i * 3.3) * 22);
        const x = Math.round(((hash(i * 7.7) * (W + 60) + (motion ? t * (1.2 + i * 0.4) : 0)) % (W + 60)) - 40);
        const y = 6 + Math.floor(hash(i * 2.2) * (horizon * 0.45));
        c.fillRect(x, y, cw, 2); c.fillRect(x + 4, y - 2, cw - 10, 2); c.fillRect(x + 8, y - 3, Math.max(4, cw - 20), 1);
      }
    }
    let bx = 0, b = Math.round(seed * 10);
    const cityTo = showSun ? Math.round(W * 0.52) : win.wall === "x" ? W : Math.round(W * 0.8);
    while (bx < cityTo) {
      const bw = 6 + Math.floor(hash(b * 3.1) * 10);
      const bh = Math.min(horizon - 6, 8 + Math.floor(hash(b * 7.7) * (win.wall === "x" ? 22 : 34)) + (b % 6 === 3 ? 12 : 0));
      const ww = Math.min(bw, cityTo - bx);
      c.fillStyle = hash(b) > 0.5 ? L.city[0] : L.city[1]; c.fillRect(bx, horizon - bh, ww, bh);
      c.fillStyle = L.city[2]; c.fillRect(bx, horizon - bh, 1, bh);
      if (L.lights === 0) { c.fillStyle = "rgba(255,255,255,0.18)"; for (let yy = horizon - bh + 2; yy < horizon - 1; yy += 3) c.fillRect(bx + 1, yy, ww - 2, 1); }
      if (b % 6 === 3) { c.fillStyle = L.city[0]; c.fillRect(bx + Math.floor(ww / 2), horizon - bh - 7, 1, 7); c.fillStyle = motion && Math.floor(t * 1.2) % 2 ? "#FF4433" : "#7A2A2A"; c.fillRect(bx + Math.floor(ww / 2), horizon - bh - 8, 1, 1); }
      if (L.lights > 0) {
        c.fillStyle = "#FFD27A";
        for (let yy = horizon - bh + 2; yy < horizon - 1; yy += 3) for (let xx = bx + 1; xx < bx + ww - 1; xx += 2) if (hash(xx * 13 + yy * 7) > 1 - L.lights) c.fillRect(xx, yy, 1, 1);
      }
      bx += ww + (hash(b * 5.3) > 0.7 ? 1 : 0); b++;
    }
    for (let y = horizon; y < Hh; y++) { const k = (y - horizon) / (Hh - horizon); c.fillStyle = L.sea[k < 0.15 ? 0 : k < 0.45 ? 1 : k < 0.75 ? 2 : 3]; c.fillRect(0, y, W, 1); }
    const glintX = !showSun ? -99 : day.sun !== null ? arc(day.sun)[0] : day.moon !== null ? arc(day.moon)[0] : -99;
    for (let y = horizon + 1; y < Hh; y += 2) {
      const k = (y - horizon) / (Hh - horizon);
      const half = Math.round((day.sun !== null ? 11 : 6) - k * 4), off = motion ? Math.round(Math.sin(t * 2 + y) * 2) : 0;
      c.fillStyle = L.glint; c.fillRect(glintX - half + off, y, half * 2, 1);
    }
    if (L.lights > 0) { c.fillStyle = "rgba(255,210,122,0.45)"; for (let x = 0; x < cityTo; x += 3) if (hash(x * 1.3) > 0.55) c.fillRect(x, horizon + 1 + Math.floor(hash(x * 3) * 5), 1, 1); }
    if (motion) {
      for (let i = 0; i < 16; i++) { if (Math.floor(t * 1.5 + i) % 3) continue; c.fillStyle = "rgba(255,255,255,0.45)"; c.fillRect(Math.floor(hash(i * 7.3) * W), horizon + 2 + Math.floor(hash(i * 3.9) * (Hh - horizon - 3)), 2, 1); }
      const ph = (t % 55) / 34;
      if (ph < 1 && showSun) {
        const x = Math.round(W + 6 - ph * (W + 20)), y = horizon + 5;
        const night = day.phase === "noche";
        c.fillStyle = "rgba(255,255,255,0.45)"; c.fillRect(x + 9, y + 3, 7, 1);
        c.fillStyle = night ? "#05060F" : "#17142A"; c.fillRect(x, y + 1, 10, 2); c.fillRect(x + 1, y + 3, 8, 1);
        c.fillStyle = night ? "#FFD27A" : "#F3F0EA"; c.fillRect(x + 3, y - 1, 5, 2); c.fillStyle = "#FF4433"; c.fillRect(x + 4, y - 2, 1, 1);
        if (night) { c.fillStyle = "#3EDB5A"; c.fillRect(x + 9, y, 1, 1); }
      }
    }
    if (win.wall === "y") onPlane(ctx, f, c.canvas, "x", win.a0, 0, WIN_HIGH);
    else onPlane(ctx, f, c.canvas, "y", 0, win.a1, WIN_HIGH);
  }
}
