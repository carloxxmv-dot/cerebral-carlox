import { OUTLINE, P, fillPoly, line, px, shade, type Frame, type Pt } from "./iso";

export const HOOP_POS = {
  x: 14.05,
  y: 0.65,
  rimY: 0.92,
  rimZ: 56,
  boardZ0: 52,
  boardZ1: 72,
} as const;

export const VIRGIL_SHOOT_POS = {
  x: 13.5,
  y: 3.35,
  z: 30,
} as const;

const SHOT_CYCLE_SEC = 3.0;

export interface BasketballFrameState {
  ballX: number;
  ballY: number;
  ballZ: number;
  ballVisible: boolean;
  holdingBall: boolean;
  armRaise: number;
  netSwish: number;
  swishFlash: boolean;
}

export function basketballAnimState(
  t: number,
  working: boolean,
  motion: boolean,
): BasketballFrameState {
  if (!working) {
    return {
      ballX: VIRGIL_SHOOT_POS.x + 0.15,
      ballY: VIRGIL_SHOOT_POS.y - 0.55,
      ballZ: 20,
      ballVisible: false,
      holdingBall: false,
      armRaise: 0,
      netSwish: 0,
      swishFlash: false,
    };
  }

  const phase = motion
    ? (((t % SHOT_CYCLE_SEC) + SHOT_CYCLE_SEC) % SHOT_CYCLE_SEC) / SHOT_CYCLE_SEC
    : 0.42;

  const startX = VIRGIL_SHOOT_POS.x;
  const startY = VIRGIL_SHOOT_POS.y;
  const startZ = VIRGIL_SHOOT_POS.z + 4;
  const targetX = HOOP_POS.x;
  const targetY = HOOP_POS.rimY;
  const targetZ = HOOP_POS.rimZ;

  if (phase < 0.18) {
    const p = phase / 0.18;
    return {
      ballX: startX,
      ballY: startY,
      ballZ: startZ + p * 3,
      ballVisible: true,
      holdingBall: true,
      armRaise: p * 0.45,
      netSwish: 0,
      swishFlash: false,
    };
  }

  if (phase < 0.28) {
    const p = (phase - 0.18) / 0.1;
    return {
      ballX: startX,
      ballY: startY,
      ballZ: startZ + 3 + p * 6,
      ballVisible: true,
      holdingBall: p < 0.4,
      armRaise: 0.45 + p * 0.55,
      netSwish: 0,
      swishFlash: false,
    };
  }

  if (phase < 0.6) {
    const p = (phase - 0.28) / 0.32;
    const ballX = startX + (targetX - startX) * p;
    const ballY = startY + (targetY - startY) * p;
    const arc = Math.sin(p * Math.PI) * 26;
    const ballZ = startZ + 9 + (targetZ - (startZ + 9)) * p + arc;
    return {
      ballX,
      ballY,
      ballZ,
      ballVisible: true,
      holdingBall: false,
      armRaise: Math.max(0, 1 - p * 1.8),
      netSwish: 0,
      swishFlash: false,
    };
  }

  if (phase < 0.72) {
    const p = (phase - 0.6) / 0.12;
    return {
      ballX: targetX,
      ballY: targetY,
      ballZ: targetZ - p * 15,
      ballVisible: true,
      holdingBall: false,
      armRaise: 0,
      netSwish: Math.sin(p * Math.PI * 2) * 1.6,
      swishFlash: p > 0.25,
    };
  }

  const p = (phase - 0.72) / 0.28;
  const ballX = targetX + (startX - targetX) * p;
  const ballY = targetY + (startY - targetY) * p;
  const bounce = Math.abs(Math.sin(p * Math.PI * 1.5)) * (1 - p) * 14;
  const baseZ = 41 * (1 - p) + startZ * p;
  return {
    ballX,
    ballY,
    ballZ: baseZ + bounce,
    ballVisible: true,
    holdingBall: p > 0.9,
    armRaise: p > 0.85 ? 0.2 : 0,
    netSwish: p < 0.2 ? Math.sin(p * 24) * (1 - p * 5) : 0,
    swishFlash: p < 0.16,
  };
}

export function drawBasketballHoop(
  ctx: CanvasRenderingContext2D,
  f: Frame,
  anim: BasketballFrameState,
) {
  const { x, y, rimY, rimZ, boardZ0, boardZ1 } = HOOP_POS;

  const basePts: Pt[] = [
    P(f, x - 0.28, y - 0.22, 0),
    P(f, x + 0.28, y - 0.22, 0),
    P(f, x + 0.28, y + 0.22, 0),
    P(f, x - 0.28, y + 0.22, 0),
  ];
  fillPoly(ctx, basePts, "#262833");
  for (let i = 0; i < 4; i++) {
    line(ctx, basePts[i], basePts[(i + 1) % 4], OUTLINE);
  }
  const baseTop: Pt[] = [
    P(f, x - 0.24, y - 0.18, 4),
    P(f, x + 0.24, y - 0.18, 4),
    P(f, x + 0.24, y + 0.18, 4),
    P(f, x - 0.24, y + 0.18, 4),
  ];
  fillPoly(ctx, baseTop, "#383B4A");

  const pBot = P(f, x, y, 4);
  const pTop = P(f, x, y, boardZ0 + 8);
  line(ctx, [pBot[0] - 1, pBot[1]], [pTop[0] - 1, pTop[1]], OUTLINE);
  line(ctx, [pBot[0] + 1, pBot[1]], [pTop[0] + 1, pTop[1]], OUTLINE);
  line(ctx, pBot, pTop, "#4F5565");

  const bY = y + 0.1;
  line(ctx, P(f, x, y, boardZ0 + 6), P(f, x, bY, boardZ0 + 6), "#2E323D");

  const bl = P(f, x - 0.56, bY, boardZ0);
  const br = P(f, x + 0.56, bY, boardZ0);
  const tr = P(f, x + 0.56, bY, boardZ1);
  const tl = P(f, x - 0.56, bY, boardZ1);

  ctx.globalAlpha = 0.88;
  fillPoly(ctx, [bl, br, tr, tl], "#F8FAFC");
  ctx.globalAlpha = 1;
  for (const [a, b] of [
    [bl, br],
    [br, tr],
    [tr, tl],
    [tl, bl],
  ] as [Pt, Pt][]) {
    line(ctx, a, b, OUTLINE);
  }

  const sq0 = P(f, x - 0.22, bY, rimZ - 1);
  const sq1 = P(f, x + 0.22, bY, rimZ - 1);
  const sq2 = P(f, x + 0.22, bY, rimZ + 9);
  const sq3 = P(f, x - 0.22, bY, rimZ + 9);
  for (const [a, b] of [
    [sq0, sq1],
    [sq1, sq2],
    [sq2, sq3],
    [sq3, sq0],
  ] as [Pt, Pt][]) {
    line(ctx, a, b, "#FF5A1F");
  }

  const sw = anim.netSwish;
  const rL = P(f, x - 0.22, rimY, rimZ);
  const rR = P(f, x + 0.22, rimY, rimZ);
  const rF = P(f, x, rimY + 0.22, rimZ);
  const rB = P(f, x, rimY - 0.16, rimZ);

  const nL = P(f, x - 0.14, rimY, rimZ - 9);
  const nR = P(f, x + 0.14, rimY, rimZ - 9);
  const nF = P(f, x, rimY + 0.12, rimZ - 9);
  const shift = (pt: Pt): Pt => [pt[0] + sw, pt[1]];

  line(ctx, rL, shift(nL), "#E2E8F0");
  line(ctx, rR, shift(nR), "#E2E8F0");
  line(ctx, rF, shift(nF), "#FFFFFF");
  line(ctx, rL, shift(nF), "rgba(255,255,255,0.75)");
  line(ctx, rR, shift(nF), "rgba(255,255,255,0.75)");
  line(ctx, shift(nL), shift(nF), "#CBD5E1");
  line(ctx, shift(nF), shift(nR), "#CBD5E1");

  for (const [a, b] of [
    [rB, rR],
    [rR, rF],
    [rF, rL],
    [rL, rB],
  ] as [Pt, Pt][]) {
    line(ctx, [a[0], a[1] + 1], [b[0], b[1] + 1], OUTLINE);
    line(ctx, a, b, "#FF5A1F");
  }

  if (anim.swishFlash) {
    const [fx, fy] = P(f, x, rimY, boardZ1 + 6);
    px(ctx, fx - 5, fy - 2, 2, 2, "#FFE135");
    px(ctx, fx + 4, fy - 3, 2, 2, "#3ECF8E");
    px(ctx, fx, fy - 5, 2, 2, "#FFFFFF");
  }
}

export function drawBasketball(
  ctx: CanvasRenderingContext2D,
  f: Frame,
  anim: BasketballFrameState,
) {
  if (!anim.ballVisible) return;
  const [sx, sy] = P(f, anim.ballX, anim.ballY, 0);
  const [bx, by] = P(f, anim.ballX, anim.ballY, anim.ballZ);

  ctx.globalAlpha = Math.max(0.08, 0.24 - anim.ballZ * 0.0025);
  px(ctx, sx - 3, sy - 1, 6, 2, "#000000");
  ctx.globalAlpha = 1;

  const x = Math.round(bx) - 3;
  const y = Math.round(by) - 6;
  px(ctx, x + 1, y, 5, 1, OUTLINE);
  px(ctx, x, y + 1, 7, 5, OUTLINE);
  px(ctx, x + 1, y + 6, 5, 1, OUTLINE);
  px(ctx, x + 1, y + 1, 5, 5, "#FF7A1A");
  px(ctx, x + 4, y + 3, 2, 3, shade("#FF7A1A", -0.25));
  px(ctx, x + 2, y + 1, 2, 1, "#FFB366");
  px(ctx, x + 3, y + 1, 1, 5, "#4A2511");
  px(ctx, x + 1, y + 3, 5, 1, "#4A2511");
}
