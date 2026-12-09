import { OUTLINE, P, fillPoly, line, px, shade, type Frame, type Pt } from "./iso";

export const PITCH_BOUNDS = {
  x0: 0.16,
  y0: 5.7,
  x1: 4.32,
  y1: 11.55,
} as const;

export const GOAL_POS = {
  xBack: 0.24,
  xFront: 1.06,
  y0: 7.05,
  y1: 10.2,
  height: 30,
} as const;

export const GOAL_CENTER_Y = (GOAL_POS.y0 + GOAL_POS.y1) / 2;
export const GOALKEEPER_BASE_POS = { x: 1.24, y: GOAL_CENTER_Y } as const;
export const MESSI_STRIKE_POS = { x: 3.55, y: GOAL_CENTER_Y } as const;
export const BALL_REST_POS = { x: 1.95, y: GOAL_CENTER_Y } as const;

const KICK_CYCLE_SEC = 2.8;

export interface SoccerFrameState {
  ballX: number;
  ballY: number;
  ballZ: number;
  windup: number;
  kicking: boolean;
  netShake: number;
  goalFlash: boolean;
  saveFlash: boolean;
  goalieOffsetY: number;
  goalieJumpZ: number;
  goalieDiving: boolean;
}

interface ShotPattern {
  targetY: number;
  targetZ: number;
  keeperY: number;
  keeperZ: number;
  saved: boolean;
}

const SHOT_PATTERNS: ShotPattern[] = [
  { targetY: -0.78, targetZ: 6, keeperY: -0.74, keeperZ: 4, saved: true },
  { targetY: 0.85, targetZ: 21, keeperY: -0.35, keeperZ: 3, saved: false },
  { targetY: 0.62, targetZ: 13, keeperY: 0.6, keeperZ: 8, saved: true },
  { targetY: -0.9, targetZ: 18, keeperY: 0.45, keeperZ: 2, saved: false },
];

export function soccerAnimState(
  t: number,
  working: boolean,
  motion: boolean,
  hasGoalkeeper = false,
): SoccerFrameState {
  if (!working) {
    return {
      ballX: BALL_REST_POS.x,
      ballY: BALL_REST_POS.y,
      ballZ: 0,
      windup: 0,
      kicking: false,
      netShake: 0,
      goalFlash: false,
      saveFlash: false,
      goalieOffsetY: 0,
      goalieJumpZ: 0,
      goalieDiving: false,
    };
  }

  const cycleIdx = motion ? Math.max(0, Math.floor(t / KICK_CYCLE_SEC)) : 0;
  const pattern = SHOT_PATTERNS[cycleIdx % SHOT_PATTERNS.length];
  const saved = hasGoalkeeper && pattern.saved;
  const phase = motion
    ? (((t % KICK_CYCLE_SEC) + KICK_CYCLE_SEC) % KICK_CYCLE_SEC) / KICK_CYCLE_SEC
    : 0.38;

  const startX = MESSI_STRIKE_POS.x - 0.24;
  const startY = MESSI_STRIKE_POS.y;
  const targetY = GOAL_CENTER_Y + pattern.targetY;
  const endX = saved ? GOALKEEPER_BASE_POS.x + 0.18 : GOAL_POS.xBack + 0.26;
  const readyShift = hasGoalkeeper && motion ? Math.sin(t * 4.5) * 0.14 : 0;

  if (phase < 0.18) {
    const p = phase / 0.18;
    return {
      ballX: startX,
      ballY: startY,
      ballZ: 0,
      windup: p,
      kicking: false,
      netShake: 0,
      goalFlash: false,
      saveFlash: false,
      goalieOffsetY: readyShift,
      goalieJumpZ: 0,
      goalieDiving: false,
    };
  }

  if (phase < 0.27) {
    return {
      ballX: startX,
      ballY: startY,
      ballZ: 0,
      windup: 1,
      kicking: true,
      netShake: 0,
      goalFlash: false,
      saveFlash: false,
      goalieOffsetY: readyShift,
      goalieJumpZ: 0,
      goalieDiving: false,
    };
  }

  if (phase < 0.56) {
    const p = (phase - 0.27) / 0.29;
    const ease = 1 - Math.pow(1 - p, 2);
    const ballX = startX + (endX - startX) * p;
    const ballY = startY + (targetY - startY) * p;
    const arc = Math.sin(p * Math.PI) * 8;
    const ballZ = pattern.targetZ * p + arc;
    const hit = p > 0.8;

    return {
      ballX,
      ballY,
      ballZ,
      windup: 0,
      kicking: p < 0.22,
      netShake: !saved && hit ? Math.sin(p * 42) * 1.8 : 0,
      goalFlash: !saved && hit,
      saveFlash: saved && hit,
      goalieOffsetY: readyShift * (1 - ease) + pattern.keeperY * ease,
      goalieJumpZ: Math.sin(p * Math.PI) * pattern.keeperZ,
      goalieDiving: p > 0.15,
    };
  }

  if (phase < 0.86) {
    const p = (phase - 0.56) / 0.3;
    const reboundStartX = endX;
    const reboundStartY = saved ? GOAL_CENTER_Y + pattern.keeperY : targetY;
    const ballX = reboundStartX + (startX - reboundStartX) * p;
    const ballY = reboundStartY + (startY - reboundStartY) * p;
    const bounce = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * (saved ? 9 : 5);
    const settle = Math.max(0, 1 - p * 1.6);

    return {
      ballX,
      ballY,
      ballZ: bounce,
      windup: 0,
      kicking: false,
      netShake: !saved && p < 0.3 ? Math.sin(p * 32) * (1 - p * 3) : 0,
      goalFlash: !saved && p < 0.24,
      saveFlash: saved && p < 0.24,
      goalieOffsetY: pattern.keeperY * settle,
      goalieJumpZ: 0,
      goalieDiving: p < 0.35,
    };
  }

  return {
    ballX: startX,
    ballY: startY,
    ballZ: 0,
    windup: 0,
    kicking: false,
    netShake: 0,
    goalFlash: false,
    saveFlash: false,
    goalieOffsetY: readyShift * 0.5,
    goalieJumpZ: 0,
    goalieDiving: false,
  };
}

export function drawSoccerTurf(ctx: CanvasRenderingContext2D, f: Frame) {
  const { x0, y0, x1, y1 } = PITCH_BOUNDS;
  ctx.globalAlpha = 0.16;
  fillPoly(
    ctx,
    [
      P(f, x0 + 0.05, y0 + 0.06),
      P(f, x1 + 0.05, y0 + 0.06),
      P(f, x1 + 0.05, y1 + 0.06),
      P(f, x0 + 0.05, y1 + 0.06),
    ],
    "#000000",
  );
  ctx.globalAlpha = 1;

  fillPoly(ctx, [P(f, x0, y0), P(f, x1, y0), P(f, x1, y1), P(f, x0, y1)], "#2E9C3C");

  const stripes = 7;
  for (let i = 0; i < stripes; i++) {
    if (i % 2 === 1) continue;
    const sx0 = x0 + ((x1 - x0) * i) / stripes;
    const sx1 = x0 + ((x1 - x0) * (i + 1)) / stripes;
    fillPoly(
      ctx,
      [P(f, sx0, y0), P(f, sx1, y0), P(f, sx1, y1), P(f, sx0, y1)],
      "#37B146",
    );
  }

  const inset = 0.12;
  const chalk: Pt[] = [
    P(f, x0 + inset, y0 + inset),
    P(f, x1 - inset, y0 + inset),
    P(f, x1 - inset, y1 - inset),
    P(f, x0 + inset, y1 - inset),
  ];
  for (let i = 0; i < 4; i++) {
    line(ctx, chalk[i], chalk[(i + 1) % 4], "#EBF7E8");
  }

  const boxX0 = GOAL_POS.xFront;
  const areaSmallX = boxX0 + 0.72;
  const areaSmallY0 = GOAL_POS.y0 - 0.35;
  const areaSmallY1 = GOAL_POS.y1 + 0.35;
  line(ctx, P(f, boxX0, areaSmallY0), P(f, areaSmallX, areaSmallY0), "#EBF7E8");
  line(ctx, P(f, areaSmallX, areaSmallY0), P(f, areaSmallX, areaSmallY1), "#EBF7E8");
  line(ctx, P(f, areaSmallX, areaSmallY1), P(f, boxX0, areaSmallY1), "#EBF7E8");

  const areaBigX = boxX0 + 1.85;
  const areaBigY0 = GOAL_POS.y0 - 0.95;
  const areaBigY1 = GOAL_POS.y1 + 0.95;
  line(ctx, P(f, boxX0, areaBigY0), P(f, areaBigX, areaBigY0), "#EBF7E8");
  line(ctx, P(f, areaBigX, areaBigY0), P(f, areaBigX, areaBigY1), "#EBF7E8");
  line(ctx, P(f, areaBigX, areaBigY1), P(f, boxX0, areaBigY1), "#EBF7E8");

  const arcPts: Pt[] = [];
  for (let i = 0; i <= 8; i++) {
    const ang = -0.68 + (1.36 * i) / 8;
    arcPts.push(
      P(f, areaBigX + Math.cos(ang) * 0.42 - 0.14, GOAL_CENTER_Y + Math.sin(ang) * 0.85),
    );
  }
  for (let i = 0; i < arcPts.length - 1; i++) {
    line(ctx, arcPts[i], arcPts[i + 1], "#EBF7E8");
  }

  const [px0, py0] = P(f, MESSI_STRIKE_POS.x - 0.24, MESSI_STRIKE_POS.y);
  px(ctx, px0 - 1, py0 - 1, 3, 2, "#FFFFFF");
}

export function drawSoccerGoal(
  ctx: CanvasRenderingContext2D,
  f: Frame,
  anim: SoccerFrameState,
) {
  const { xBack, xFront, y0, y1, height } = GOAL_POS;
  const backH = height - 4;
  const shake = anim.netShake;

  const bl = P(f, xBack, y0, 0);
  const br = P(f, xBack, y1, 0);
  const fl = P(f, xFront, y0, 0);
  const fr = P(f, xFront, y1, 0);

  const tl = P(f, xFront, y0, height);
  const tr = P(f, xFront, y1, height);
  const tbl = P(f, xBack, y0, backH);
  const tbr = P(f, xBack, y1, backH);

  const shiftPt = (pt: Pt, dx: number): Pt => [pt[0] + dx, pt[1]];

  ctx.globalAlpha = 0.24;
  fillPoly(ctx, [bl, br, tbr, tbl].map((pt) => shiftPt(pt, shake)), "#D8E8F4");
  fillPoly(ctx, [fl, bl, tbl, tl], "#C2D8E8");
  fillPoly(ctx, [fr, br, tbr, tr], "#B0C8DC");
  fillPoly(ctx, [tl, tr, tbr, tbl], "#DCEAF6");
  ctx.globalAlpha = 1;

  for (let i = 1; i < 8; i++) {
    const k = i / 8;
    const hy = y0 + (y1 - y0) * k;
    line(
      ctx,
      shiftPt(P(f, xBack, hy, 0), shake),
      shiftPt(P(f, xBack, hy, backH), shake),
      "rgba(255,255,255,0.45)",
    );
    line(
      ctx,
      shiftPt(P(f, xBack, hy, backH), shake),
      P(f, xFront, hy, height),
      "rgba(255,255,255,0.45)",
    );
  }
  for (let j = 1; j < 5; j++) {
    const z = backH * (j / 5);
    line(
      ctx,
      shiftPt(P(f, xBack, y0, z), shake),
      shiftPt(P(f, xBack, y1, z), shake),
      "rgba(255,255,255,0.45)",
    );
    line(ctx, P(f, xBack, y0, z), P(f, xFront, y0, (height * j) / 5), "rgba(255,255,255,0.35)");
    line(ctx, P(f, xBack, y1, z), P(f, xFront, y1, (height * j) / 5), "rgba(255,255,255,0.35)");
  }

  for (const [a, b] of [
    [fl, bl],
    [fr, br],
    [bl, br],
    [bl, tbl],
    [br, tbr],
    [tl, tbl],
    [tr, tbr],
    [tbl, tbr],
  ] as [Pt, Pt][]) {
    line(ctx, a, b, "#C9D4DE");
  }

  const drawPost = (a: Pt, b: Pt) => {
    line(ctx, [a[0] - 1, a[1]], [b[0] - 1, b[1]], OUTLINE);
    line(ctx, [a[0] + 1, a[1]], [b[0] + 1, b[1]], OUTLINE);
    line(ctx, a, b, "#FFFFFF");
  };
  drawPost(fl, tl);
  drawPost(fr, tr);
  line(ctx, [tl[0], tl[1] - 1], [tr[0], tr[1] - 1], OUTLINE);
  line(ctx, [tl[0], tl[1] + 1], [tr[0], tr[1] + 1], OUTLINE);
  line(ctx, tl, tr, "#FFFFFF");

  if (anim.goalFlash) {
    const [gx, gy] = P(f, xFront, GOAL_CENTER_Y, height + 9);
    px(ctx, gx - 5, gy - 2, 2, 2, "#FFE135");
    px(ctx, gx + 4, gy - 3, 2, 2, "#FFE135");
    px(ctx, gx, gy - 6, 3, 3, "#FFFFFF");
  } else if (anim.saveFlash) {
    const [gx, gy] = P(f, xFront + 0.15, GOAL_CENTER_Y, height + 8);
    px(ctx, gx - 4, gy - 2, 2, 2, "#3ECF8E");
    px(ctx, gx + 3, gy - 2, 2, 2, "#60A5FA");
    px(ctx, gx, gy - 5, 2, 2, "#FFFFFF");
  }
}

export function drawSoccerBall(
  ctx: CanvasRenderingContext2D,
  f: Frame,
  anim: SoccerFrameState,
) {
  const [sx, sy] = P(f, anim.ballX, anim.ballY, 0);
  const [bx, by] = P(f, anim.ballX, anim.ballY, anim.ballZ);

  ctx.globalAlpha = Math.max(0.12, 0.3 - anim.ballZ * 0.01);
  px(ctx, sx - 3, sy - 1, 6, 2, "#000000");
  ctx.globalAlpha = 1;

  const x = Math.round(bx) - 3;
  const y = Math.round(by) - 6;
  px(ctx, x + 1, y, 5, 1, OUTLINE);
  px(ctx, x, y + 1, 7, 5, OUTLINE);
  px(ctx, x + 1, y + 6, 5, 1, OUTLINE);
  px(ctx, x + 1, y + 1, 5, 5, "#FFFFFF");
  px(ctx, x + 2, y + 2, 2, 2, "#1A1A22");
  px(ctx, x + 1, y + 4, 2, 2, shade("#FFFFFF", -0.22));
  px(ctx, x + 4, y + 1, 2, 2, "#2A2A34");
}
