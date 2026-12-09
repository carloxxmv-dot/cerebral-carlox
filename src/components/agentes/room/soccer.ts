import { OUTLINE, P, fillPoly, line, px, shade, type Frame, type Pt } from "./iso";

export const PITCH_BOUNDS = {
  x0: 3.1,
  y0: 7.2,
  x1: 5.5,
  y1: 9.5,
} as const;

export const GOAL_POS = {
  x0: 3.95,
  x1: 5.05,
  yFront: 7.55,
  yBack: 7.12,
  height: 18,
} as const;

export const MESSI_STRIKE_POS = { x: 4.5, y: 8.65 } as const;
export const BALL_REST_POS = { x: 4.15, y: 7.85 } as const;

const KICK_CYCLE_SEC = 2.6;

export interface SoccerFrameState {
  ballX: number;
  ballY: number;
  ballZ: number;
  windup: number;
  kicking: boolean;
  netShake: number;
  goalFlash: boolean;
}

export function soccerAnimState(
  t: number,
  working: boolean,
  motion: boolean,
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
    };
  }

  const phase = motion ? ((t % KICK_CYCLE_SEC) + KICK_CYCLE_SEC) % KICK_CYCLE_SEC / KICK_CYCLE_SEC : 0.35;
  const startY = MESSI_STRIKE_POS.y - 0.16;
  const goalY = GOAL_POS.yFront - 0.18;

  if (phase < 0.18) {
    const p = phase / 0.18;
    return {
      ballX: MESSI_STRIKE_POS.x,
      ballY: startY,
      ballZ: 0,
      windup: p,
      kicking: false,
      netShake: 0,
      goalFlash: false,
    };
  }

  if (phase < 0.28) {
    return {
      ballX: MESSI_STRIKE_POS.x,
      ballY: startY,
      ballZ: 0,
      windup: 1,
      kicking: true,
      netShake: 0,
      goalFlash: false,
    };
  }

  if (phase < 0.56) {
    const p = (phase - 0.28) / 0.28;
    const ballX = MESSI_STRIKE_POS.x + Math.sin(p * Math.PI) * 0.14;
    const ballY = startY + (goalY - startY) * p;
    const ballZ = Math.sin(p * Math.PI) * 11;
    const hit = p > 0.78;
    return {
      ballX,
      ballY,
      ballZ,
      windup: 0,
      kicking: p < 0.22,
      netShake: hit ? Math.sin(p * 40) * 1.5 : 0,
      goalFlash: hit,
    };
  }

  if (phase < 0.85) {
    const p = (phase - 0.56) / 0.29;
    const ballY = goalY + (startY - goalY) * p;
    const bounce = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * 4;
    return {
      ballX: MESSI_STRIKE_POS.x - Math.sin(p * Math.PI) * 0.08,
      ballY,
      ballZ: bounce,
      windup: 0,
      kicking: false,
      netShake: p < 0.3 ? Math.sin(p * 30) * (1 - p * 3) : 0,
      goalFlash: p < 0.25,
    };
  }

  return {
    ballX: MESSI_STRIKE_POS.x,
    ballY: startY,
    ballZ: 0,
    windup: 0,
    kicking: false,
    netShake: 0,
    goalFlash: false,
  };
}

export function drawSoccerTurf(ctx: CanvasRenderingContext2D, f: Frame) {
  const { x0, y0, x1, y1 } = PITCH_BOUNDS;
  ctx.globalAlpha = 0.16;
  fillPoly(
    ctx,
    [P(f, x0 + 0.04, y0 + 0.06), P(f, x1 + 0.04, y0 + 0.06), P(f, x1 + 0.04, y1 + 0.06), P(f, x0 + 0.04, y1 + 0.06)],
    "#000000",
  );
  ctx.globalAlpha = 1;

  fillPoly(ctx, [P(f, x0, y0), P(f, x1, y0), P(f, x1, y1), P(f, x0, y1)], "#2E9C3C");

  const stripes = 5;
  for (let i = 0; i < stripes; i++) {
    if (i % 2 === 1) continue;
    const sy0 = y0 + ((y1 - y0) * i) / stripes;
    const sy1 = y0 + ((y1 - y0) * (i + 1)) / stripes;
    fillPoly(ctx, [P(f, x0, sy0), P(f, x1, sy0), P(f, x1, sy1), P(f, x0, sy1)], "#37B146");
  }

  const inset = 0.08;
  const chalk: Pt[] = [
    P(f, x0 + inset, y0 + inset),
    P(f, x1 - inset, y0 + inset),
    P(f, x1 - inset, y1 - inset),
    P(f, x0 + inset, y1 - inset),
  ];
  for (let i = 0; i < 4; i++) {
    line(ctx, chalk[i], chalk[(i + 1) % 4], "#EBF7E8");
  }

  line(ctx, P(f, x0 + 0.45, y0 + inset), P(f, x0 + 0.45, y0 + 0.65), "#EBF7E8");
  line(ctx, P(f, x1 - 0.45, y0 + inset), P(f, x1 - 0.45, y0 + 0.65), "#EBF7E8");
  line(ctx, P(f, x0 + 0.45, y0 + 0.65), P(f, x1 - 0.45, y0 + 0.65), "#EBF7E8");

  const [px0, py0] = P(f, MESSI_STRIKE_POS.x, MESSI_STRIKE_POS.y - 0.14);
  px(ctx, px0 - 1, py0, 2, 1, "#FFFFFF");
}

export function drawSoccerGoal(
  ctx: CanvasRenderingContext2D,
  f: Frame,
  anim: SoccerFrameState,
) {
  const { x0, x1, yFront, yBack, height } = GOAL_POS;
  const shake = anim.netShake;

  const bl = P(f, x0, yBack, 0);
  const br = P(f, x1, yBack, 0);
  const fl = P(f, x0, yFront, 0);
  const fr = P(f, x1, yFront, 0);

  const tl = P(f, x0, yFront, height);
  const tr = P(f, x1, yFront, height);
  const tbl = P(f, x0, yBack, height - 3);
  const tbr = P(f, x1, yBack, height - 3);

  const shiftPt = (pt: Pt, dx: number): Pt => [pt[0] + dx, pt[1]];

  ctx.globalAlpha = 0.22;
  fillPoly(ctx, [bl, br, tbr, tbl].map((pt) => shiftPt(pt, shake)), "#D8E8F4");
  fillPoly(ctx, [fl, bl, tbl, tl], "#C2D8E8");
  fillPoly(ctx, [fr, br, tbr, tr], "#B0C8DC");
  ctx.globalAlpha = 1;

  for (let i = 1; i < 6; i++) {
    const k = i / 6;
    const hx = x0 + (x1 - x0) * k;
    line(ctx, shiftPt(P(f, hx, yBack, 0), shake), shiftPt(P(f, hx, yBack, height - 3), shake), "rgba(255,255,255,0.42)");
    line(ctx, shiftPt(P(f, hx, yBack, height - 3), shake), P(f, hx, yFront, height), "rgba(255,255,255,0.42)");
  }
  for (let j = 1; j < 4; j++) {
    const z = (height - 3) * (j / 4);
    line(ctx, shiftPt(P(f, x0, yBack, z), shake), shiftPt(P(f, x1, yBack, z), shake), "rgba(255,255,255,0.42)");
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
    const [gx, gy] = P(f, (x0 + x1) / 2, yFront, height + 7);
    px(ctx, gx - 4, gy - 2, 2, 2, "#FFE135");
    px(ctx, gx + 3, gy - 3, 2, 2, "#FFE135");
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

  ctx.globalAlpha = Math.max(0.12, 0.28 - anim.ballZ * 0.012);
  px(ctx, sx - 2, sy - 1, 5, 2, "#000000");
  ctx.globalAlpha = 1;

  const x = Math.round(bx) - 3;
  const y = Math.round(by) - 5;
  px(ctx, x + 1, y, 4, 1, OUTLINE);
  px(ctx, x, y + 1, 6, 4, OUTLINE);
  px(ctx, x + 1, y + 5, 4, 1, OUTLINE);
  px(ctx, x + 1, y + 1, 4, 4, "#FFFFFF");
  px(ctx, x + 2, y + 2, 2, 2, "#1A1A22");
  px(ctx, x + 1, y + 4, 1, 1, shade("#FFFFFF", -0.25));
  px(ctx, x + 4, y + 1, 1, 1, "#2A2A34");
}
