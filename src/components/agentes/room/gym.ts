import { BENCH_SPOT } from "@/lib/agentes/layout";
import { HH, HW, OUTLINE, P, fillPoly, line, prism, type Frame, type Pt } from "./iso";

export const MID = 1.5;
export const PAD = { x0: 1.38, x1: 2.76, half: 0.22, z0: 9, z1: 13 } as const;
export const RACK_LX = 2.38;
export const RACK_BAR_LX = RACK_LX - 0.1;
export const RACK_Z = 40;
export const RACK_LY = 0.72;
export const BAR_LX = 2.14;
export const BAR_HALF = 1.49;
export const PLATE_LY = 1.33;
export const PRESS_Z = [37, 33, 28, 24] as const;
export const BENCH_HEAD: [number, number, number] = [2.6, MID, 30];
const PRESS_SEQ = [0, 0, 1, 2, 3, 3, 2, 1] as const;

export const pressFrame = (t: number): 0 | 1 | 2 | 3 => PRESS_SEQ[Math.max(0, Math.floor(t * 4)) % PRESS_SEQ.length];

const PLATE = "#C8372D", PLATE_L = "#E8604E", PLATE_D = "#7E1E18", PLATE_RIM = "#9A2820", STEEL = "#D4D8DD", STEEL_D = "#7A7F88";
const RACK = "#2A2A30", RACK_L = "#4A4D56", MAT = "#2E3036", PAD_C = "#7A2E2A";

export function localFrame(f: Frame, x: number, y: number): Frame {
  return { ...f, ox: f.ox + (x - y) * HW, oy: f.oy + (x + y) * HH };
}

export function spotFrame(sx: number, sy: number): Frame {
  const ox = sx - (0.5 + BENCH_SPOT.dx - (0.5 + BENCH_SPOT.dy)) * HW;
  const oy = sy - (0.5 + BENCH_SPOT.dx + 0.5 + BENCH_SPOT.dy) * HH;
  return { ox, oy, width: 0, height: 0, w: 3, d: 3 };
}

function disc(ctx: CanvasRenderingContext2D, f: Frame, lx: number, ly: number, z: number, rx: number, rz: number, color: string, rim: string) {
  const pts: Pt[] = [];
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; pts.push(P(f, lx + Math.cos(a) * rx, ly, z + Math.sin(a) * rz)); }
  fillPoly(ctx, pts, color);
  for (let i = 0; i < pts.length; i++) line(ctx, pts[i], pts[(i + 1) % pts.length], rim);
}

function plateSet(ctx: CanvasRenderingContext2D, f: Frame, lx: number, z: number, side: 1 | -1) {
  const ly = (k: number) => MID + side * (PLATE_LY + k);
  const near = side === 1 ? 0.06 : 0;
  const layers: [number, number, number, string][] = [[0, 0.34, 9, PLATE_D], [0.06, 0.34, 9, PLATE_D], [0.12, 0.16, 4, "#2C2C34"]];
  for (const l of layers) if (l[0] === near) l[3] = PLATE;
  if (side === -1) layers.reverse();
  for (const [k, rx, rz, c] of layers) disc(ctx, f, lx, ly(k), z, rx, rz, c, OUTLINE);
  const [hx, hy] = P(f, lx, ly(near), z);
  ctx.fillStyle = PLATE_L; ctx.fillRect(Math.round(hx) - 5, Math.round(hy) - 7, 4, 1); ctx.fillRect(Math.round(hx) - 7, Math.round(hy) - 5, 1, 3);
  ctx.fillStyle = PLATE_RIM; ctx.fillRect(Math.round(hx) + 3, Math.round(hy) + 5, 3, 1);
  const [cx, cy] = P(f, lx, ly(side === 1 ? 0.12 : 0), z);
  ctx.fillStyle = OUTLINE; ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 4, 4);
  ctx.fillStyle = STEEL; ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 2, 2);
}

function bar(ctx: CanvasRenderingContext2D, f: Frame, lx: number, y0: number, y1: number, z: number) {
  line(ctx, P(f, lx, y0, z + 1), P(f, lx, y1, z + 1), OUTLINE);
  line(ctx, P(f, lx, y0, z - 2), P(f, lx, y1, z - 2), OUTLINE);
  line(ctx, P(f, lx, y0, z), P(f, lx, y1, z), STEEL);
  line(ctx, P(f, lx, y0, z - 1), P(f, lx, y1, z - 1), STEEL_D);
}

export type BarPart = "back" | "middle" | "front";

export function drawBarbell(ctx: CanvasRenderingContext2D, f: Frame, lx: number, z: number, parts: BarPart[], grip = 0.44) {
  if (parts.includes("back")) {
    bar(ctx, f, lx, MID - BAR_HALF, MID - PLATE_LY, z);
    plateSet(ctx, f, lx, z, -1);
    bar(ctx, f, lx, MID - PLATE_LY, MID - grip, z);
  }
  if (parts.includes("middle")) bar(ctx, f, lx, MID - grip, MID + grip, z);
  if (parts.includes("front")) {
    bar(ctx, f, lx, MID + grip, MID + PLATE_LY, z);
    plateSet(ctx, f, lx, z, 1);
    bar(ctx, f, lx, MID + PLATE_LY + 0.1, MID + BAR_HALF, z);
  }
}

export function drawUpright(ctx: CanvasRenderingContext2D, f: Frame, side: 1 | -1) {
  const ly = MID + side * RACK_LY - 0.04;
  prism(ctx, f, RACK_LX - 0.2, ly - 0.02, 0.4, 0.12, 0, 3, RACK);
  prism(ctx, f, RACK_LX - 0.04, ly, 0.08, 0.08, 3, RACK_Z + 4, RACK, { top: RACK_L });
  prism(ctx, f, RACK_LX - 0.12, ly + 0.01, 0.08, 0.06, RACK_Z - 4, 3, "#6A6E78", { edges: false });
  prism(ctx, f, RACK_LX - 0.13, ly + 0.01, 0.03, 0.06, RACK_Z - 4, 6, "#6A6E78", { edges: false });
}

function dumbbell(ctx: CanvasRenderingContext2D, f: Frame, lx: number, ly: number) {
  prism(ctx, f, lx, ly, 0.16, 0.14, 1, 7, "#24242A", { top: "#3A3A44" });
  prism(ctx, f, lx + 0.06, ly + 0.14, 0.04, 0.3, 4, 2, STEEL_D, { edges: false });
  prism(ctx, f, lx, ly + 0.44, 0.16, 0.14, 1, 7, "#24242A", { top: "#3A3A44" });
}

export function drawBenchBase(ctx: CanvasRenderingContext2D, f: Frame) {
  ctx.globalAlpha = 0.16;
  fillPoly(ctx, [P(f, 0.1, 0.16, 0), P(f, 2.98, 0.16, 0), P(f, 2.98, 2.98, 0), P(f, 0.1, 2.98, 0)], "#000000");
  ctx.globalAlpha = 1;
  prism(ctx, f, 0.06, 0.06, 2.88, 2.88, 0, 1, MAT, { top: MAT });
  for (const k of [1, 2]) {
    line(ctx, P(f, k * 0.96, 0.1, 1), P(f, k * 0.96, 2.9, 1), "#26282D");
    line(ctx, P(f, 0.1, k * 0.96, 1), P(f, 2.9, k * 0.96, 1), "#26282D");
  }
  dumbbell(ctx, f, 0.18, 0.28);
  dumbbell(ctx, f, 0.42, 0.28);
  prism(ctx, f, PAD.x0 + 0.1, MID - 0.1, PAD.x1 - PAD.x0 - 0.2, 0.2, 1, 2, RACK);
  for (const lx of [PAD.x0 + 0.12, PAD.x1 - 0.22]) {
    prism(ctx, f, lx, MID - 0.2, 0.1, 0.4, 1, 2, RACK);
    prism(ctx, f, lx + 0.02, MID - 0.05, 0.06, 0.1, 3, PAD.z0 - 3, "#5A5E68", { edges: false });
  }
  prism(ctx, f, PAD.x0, MID - PAD.half, PAD.x1 - PAD.x0, PAD.half * 2, PAD.z0, PAD.z1 - PAD.z0, PAD_C, { top: "#9A3E38" });
  line(ctx, P(f, PAD.x0 + 0.05, MID + PAD.half - 0.02, PAD.z1), P(f, PAD.x1 - 0.05, MID + PAD.half - 0.02, PAD.z1), "#B4554C");
}
