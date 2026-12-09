import { OUTLINE, P, px, type Frame } from "./iso";

export interface DogPlayFrameState {
  dogX: number;
  dogY: number;
  dogZ: number;
  dir: -1 | 1;
  running: boolean;
  chewing: boolean;
  plushX: number;
  plushY: number;
  plushZ: number;
  plushInMouth: boolean;
}

interface Waypoint {
  x: number;
  y: number;
}

const LOOP_WAYPOINTS: Waypoint[] = [
  { x: 4.6, y: 9.1 },
  { x: 8.8, y: 9.8 },
  { x: 13.8, y: 9.6 },
  { x: 9.4, y: 8.8 },
  { x: 9.4, y: 4.9 },
  { x: 9.3, y: 1.9 },
  { x: 5.0, y: 1.9 },
  { x: 2.3, y: 2.5 },
  { x: 3.1, y: 4.7 },
  { x: 4.2, y: 5.2 },
];

const CYCLE_SEC = 5.0;
const STEP_SIZE = 3;

function interpolatePolyline(
  pts: Waypoint[],
  progress: number,
): { x: number; y: number; vx: number; vy: number } {
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLens.push(len);
    total += len;
  }
  if (total <= 0.0001) {
    return { x: pts[0].x, y: pts[0].y, vx: 1, vy: 0 };
  }
  const targetDist = Math.max(0, Math.min(1, progress)) * total;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (acc + len >= targetDist || i === segLens.length - 1) {
      const local = len > 0.0001 ? (targetDist - acc) / len : 0;
      const a = pts[i];
      const b = pts[i + 1];
      return {
        x: a.x + (b.x - a.x) * local,
        y: a.y + (b.y - a.y) * local,
        vx: b.x - a.x,
        vy: b.y - a.y,
      };
    }
    acc += len;
  }
  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y, vx: 1, vy: 0 };
}

function screenDir(vx: number, vy: number, fallback: -1 | 1 = 1): -1 | 1 {
  const dxScreen = vx - vy;
  if (Math.abs(dxScreen) < 0.05) return fallback;
  return dxScreen >= 0 ? 1 : -1;
}

export function dogPlayAnimState(t: number, motion: boolean): DogPlayFrameState {
  if (!motion) {
    return {
      dogX: 6.8,
      dogY: 9.2,
      dogZ: 0,
      dir: 1,
      running: false,
      chewing: true,
      plushX: 7.05,
      plushY: 9.2,
      plushZ: 5,
      plushInMouth: true,
    };
  }

  const n = LOOP_WAYPOINTS.length;
  const cycle = Math.max(0, Math.floor(t / CYCLE_SEC));
  const phase = (((t % CYCLE_SEC) + CYCLE_SEC) % CYCLE_SEC) / CYCLE_SEC;

  const startIdx = (cycle * STEP_SIZE) % n;
  const pathPts: Waypoint[] = [];
  for (let i = 0; i <= STEP_SIZE; i++) {
    pathPts.push(LOOP_WAYPOINTS[(startIdx + i) % n]);
  }
  const from = pathPts[0];
  const to = pathPts[pathPts.length - 1];
  const firstStep = pathPts[1];
  const lastStep = pathPts[pathPts.length - 2];
  const launchDir = screenDir(firstStep.x - from.x, firstStep.y - from.y);
  const arriveDir = screenDir(to.x - lastStep.x, to.y - lastStep.y, launchDir);

  let plushX = to.x;
  let plushY = to.y;
  let plushZ = 0;

  if (phase < 0.16) {
    const p = phase / 0.16;
    plushX = from.x + (to.x - from.x) * p;
    plushY = from.y + (to.y - from.y) * p;
    plushZ = Math.sin(p * Math.PI) * 26;
  } else if (phase < 0.24) {
    const p = (phase - 0.16) / 0.08;
    plushZ = Math.sin(p * Math.PI) * 5;
  }

  if (phase < 0.12) {
    const alertHop = Math.sin((phase / 0.12) * Math.PI) * 2.5;
    return {
      dogX: from.x,
      dogY: from.y,
      dogZ: alertHop,
      dir: launchDir,
      running: false,
      chewing: false,
      plushX,
      plushY,
      plushZ,
      plushInMouth: false,
    };
  }

  if (phase < 0.64) {
    const runProgress = (phase - 0.12) / 0.52;
    const pos = interpolatePolyline(pathPts, runProgress);
    const gallopZ = Math.abs(Math.sin(t * 14)) * 3.5;
    return {
      dogX: pos.x,
      dogY: pos.y,
      dogZ: gallopZ,
      dir: screenDir(pos.vx, pos.vy, launchDir),
      running: true,
      chewing: false,
      plushX,
      plushY,
      plushZ,
      plushInMouth: false,
    };
  }

  const wiggle = Math.sin(t * 15) * 1.4;
  return {
    dogX: to.x - arriveDir * 0.12,
    dogY: to.y + arriveDir * 0.06,
    dogZ: Math.abs(Math.sin(t * 7)) * 1.6,
    dir: arriveDir,
    running: false,
    chewing: true,
    plushX: to.x + arriveDir * 0.14,
    plushY: to.y - arriveDir * 0.06,
    plushZ: 5 + wiggle,
    plushInMouth: true,
  };
}

export function drawPlushToy(
  ctx: CanvasRenderingContext2D,
  f: Frame,
  anim: DogPlayFrameState,
  t: number,
  motion: boolean,
) {
  if (anim.plushInMouth) return;
  const [sx, sy] = P(f, anim.plushX + 0.5, anim.plushY + 0.5, 0);
  const [px0, py0] = P(f, anim.plushX + 0.5, anim.plushY + 0.5, anim.plushZ);

  ctx.globalAlpha = Math.max(0.1, 0.28 - anim.plushZ * 0.008);
  px(ctx, sx - 4, sy - 1, 8, 3, "#000000");
  ctx.globalAlpha = 1;

  const wobble = motion ? Math.round(Math.sin(t * 9)) : 0;
  const bx = Math.round(px0) - 4;
  const by = Math.round(py0) - 6 + wobble;

  px(ctx, bx, by - 1, 9, 6, OUTLINE);
  px(ctx, bx + 1, by, 7, 4, "#F59E0B");
  px(ctx, bx, by - 2, 2, 2, "#FBBF24");
  px(ctx, bx + 7, by - 2, 2, 2, "#FBBF24");
  px(ctx, bx + 2, by + 1, 1, 1, "#18181B");
  px(ctx, bx + 5, by + 1, 1, 1, "#18181B");
  px(ctx, bx + 3, by + 2, 3, 1, "#FEF3C7");
}
