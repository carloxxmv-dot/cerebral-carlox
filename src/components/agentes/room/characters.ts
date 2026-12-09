import type { ResolvedAvatar } from "@/lib/agentes/presence";
import type { RoomState } from "@/lib/agentes/types";
import { OUTLINE, P, px, shade, type Frame } from "./iso";

export interface CharacterRenderSpec {
  id: string;
  name: string;
  avatar: ResolvedAvatar;
  status: RoomState;
  x: number;
  y: number;
  z: number;
  pose: "sit" | "stand" | "kick" | "goalkeeper" | "dog_play";
  facing: 0 | 1 | 2 | 3;
  kickWindup?: number;
  kicking?: boolean;
  goalieDiving?: boolean;
  dogDir?: -1 | 1;
  dogRunning?: boolean;
  dogChewing?: boolean;
  basketArmRaise?: number;
  t: number;
  motion: boolean;
}

const SKIN = "#F0BA8E";
const SKIN_D = "#D4966A";
const VIRGIL_SKIN = "#9C623E";
const VIRGIL_SKIN_D = "#78482B";

function drawShadow(ctx: CanvasRenderingContext2D, f: Frame, x: number, y: number, z: number, avatar: ResolvedAvatar) {
  if (z > 10) return;
  const [sx, sy] = P(f, x, y, 0);
  const w = avatar === "messi" ? 13 : 15;
  ctx.globalAlpha = Math.max(0.1, 0.24 - z * 0.015);
  px(ctx, sx - Math.floor(w / 2), sy - 1, w, 4, "#000000");
  ctx.globalAlpha = 1;
}

function drawStatusIndicator(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  status: RoomState,
  t: number,
  motion: boolean,
) {
  if (status === "sin_encargo" || status === "trabajando") return;
  const bob = motion ? Math.round(Math.sin(t * 3.5)) : 0;
  const y = by - 9 + bob;

  if (status === "espera") {
    px(ctx, bx - 6, y, 13, 7, OUTLINE);
    px(ctx, bx - 5, y + 1, 11, 5, "#EEF4FF");
    for (let i = 0; i < 3; i++) {
      const lit = !motion || Math.floor(t * 3) % 3 === i;
      px(ctx, bx - 3 + i * 3, y + 3, 2, 2, lit ? "#2F6BFF" : "#9AB0D6");
    }
    return;
  }

  if (status === "te_necesita") {
    px(ctx, bx - 4, y - 1, 9, 9, OUTLINE);
    px(ctx, bx - 3, y, 7, 7, "#FFE135");
    px(ctx, bx, y + 1, 2, 3, OUTLINE);
    px(ctx, bx, y + 5, 2, 1, OUTLINE);
    return;
  }

  if (status === "fallo") {
    px(ctx, bx - 4, y - 1, 9, 9, OUTLINE);
    px(ctx, bx - 3, y, 7, 7, "#FF4433");
    px(ctx, bx - 1, y + 1, 1, 1, "#FFFFFF");
    px(ctx, bx + 1, y + 1, 1, 1, "#FFFFFF");
    px(ctx, bx, y + 2, 1, 1, "#FFFFFF");
    px(ctx, bx - 1, y + 3, 1, 1, "#FFFFFF");
    px(ctx, bx + 1, y + 3, 1, 1, "#FFFFFF");
    return;
  }

  px(ctx, bx - 5, y, 11, 7, OUTLINE);
  px(ctx, bx - 4, y + 1, 9, 5, "#2C2C34");
  px(ctx, bx - 2, y + 3, 5, 1, "#9CA3AF");
}

function drawHumanBody(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  spec: CharacterRenderSpec,
) {
  const { avatar, pose, status, t, motion } = spec;
  const working = status === "trabajando";
  const sitting = pose === "sit";
  const isKeeper = pose === "goalkeeper";
  const isDogPlay = pose === "dog_play";
  if (isDogPlay && avatar === "apache") {
    drawApacheAllFours(ctx, bx, by, spec);
    return;
  }
  const breath = motion && !sitting && Math.sin(t * 2.2 + spec.x) > 0.5 ? 1 : 0;
  const typing = sitting && working && motion && avatar !== "carmelo" && avatar !== "virgil" ? Math.floor(t * 9) % 2 : 0;
  const keeperBounce = isKeeper && motion ? Math.round(Math.abs(Math.sin(t * 5.2))) : 0;

  let shirt = "#2F6BFF";
  let shirtShade = "#1D4ED8";
  let collar = "#FFFFFF";
  let pants = "#272B38";
  let shoes = "#1E1E24";
  let shoeHi = "#4A4E58";

  if (avatar === "messi") {
    shirt = "#C8102E";
    shirtShade = "#950B21";
    collar = "#F5C518";
    pants = "#162A5A";
    shoes = "#F5C518";
    shoeHi = "#FFF2A6";
  } else if (avatar === "apache") {
    shirt = "#355E4B";
    shirtShade = "#244234";
    collar = "#E6A85C";
    pants = "#2B3242";
    shoes = "#E8E4DC";
    shoeHi = "#FFFFFF";
  } else if (avatar === "carmelo") {
    shirt = "#2C3D5A";
    shirtShade = "#1E2B40";
    collar = "#F4F1EA";
    pants = "#635E57";
    shoes = "#5A3620";
    shoeHi = "#8C5835";
  } else if (avatar === "virgil") {
    shirt = "#212430";
    shirtShade = "#14161F";
    collar = "#FF6A1A";
    pants = "#C4AF8C";
    shoes = "#F8FAFC";
    shoeHi = "#FF6A1A";
  }

  const legY = by - (sitting ? 6 : 8) - keeperBounce;
  const torsoY = legY - 8 - breath;
  const headY = torsoY - 10;

  if (sitting) {
    px(ctx, bx - 4, legY + 1, 9, 4, OUTLINE);
    px(ctx, bx - 3, legY + 1, 3, 3, pants);
    px(ctx, bx + 1, legY + 1, 3, 3, shade(pants, -0.15));
    px(ctx, bx - 4, legY + 4, 3, 2, shoes);
    px(ctx, bx + 1, legY + 4, 3, 2, shoes);
    if (avatar === "virgil") {
      px(ctx, bx - 4, legY + 5, 3, 1, shoeHi);
      px(ctx, bx + 1, legY + 5, 3, 1, shoeHi);
    }
  } else if (isDogPlay) {
    const stride = motion ? Math.round(Math.sin(t * 9)) : 0;
    px(ctx, bx - 4 + stride, legY, 3, 7, OUTLINE);
    px(ctx, bx + 1 - stride, legY, 3, 7, OUTLINE);
    px(ctx, bx - 3 + stride, legY, 2, 5, pants);
    px(ctx, bx + 1 - stride, legY, 2, 5, shade(pants, -0.15));
    px(ctx, bx - 4 + stride, by - 3 - Math.max(0, stride), 4, 3, OUTLINE);
    px(ctx, bx - 3 + stride, by - 2 - Math.max(0, stride), 3, 2, shoes);
    px(ctx, bx + 1 - stride, by - 3 - Math.max(0, -stride), 4, 3, OUTLINE);
    px(ctx, bx + 2 - stride, by - 2 - Math.max(0, -stride), 3, 2, shoes);
  } else if (isKeeper) {
    const spread = spec.goalieDiving ? 2 : 1;
    px(ctx, bx - 5 - spread, legY, 3, 7, OUTLINE);
    px(ctx, bx + 2 + spread, legY, 3, 7, OUTLINE);
    px(ctx, bx - 4 - spread, legY, 2, 5, pants);
    px(ctx, bx + 2 + spread, legY, 2, 5, shade(pants, -0.15));
    px(ctx, bx - 5 - spread, by - 3 - keeperBounce, 4, 3, OUTLINE);
    px(ctx, bx - 4 - spread, by - 2 - keeperBounce, 3, 2, shoes);
    px(ctx, bx + 1 + spread, by - 3 - keeperBounce, 4, 3, OUTLINE);
    px(ctx, bx + 2 + spread, by - 2 - keeperBounce, 3, 2, shoes);
  } else {
    const kickOffset = spec.kicking ? -3 : spec.kickWindup ? Math.round(spec.kickWindup * 2) : 0;
    const lx = bx - 4 + kickOffset;
    const ly = by - 3 - (spec.kicking ? 2 : 0);

    px(ctx, bx - 4 + kickOffset, legY - (spec.kicking ? 1 : 0), 3, 7, OUTLINE);
    px(ctx, bx + 1, legY, 3, 7, OUTLINE);
    px(ctx, bx - 3 + kickOffset, legY - (spec.kicking ? 1 : 0), 2, 5, pants);
    px(ctx, bx + 1, legY, 2, 5, shade(pants, -0.15));

    px(ctx, lx, ly, 4, 3, OUTLINE);
    px(ctx, lx + 1, ly + 1, 3, 2, shoes);
    px(ctx, lx + 1, ly + 1, 2, 1, shoeHi);

    px(ctx, bx, by - 3, 4, 3, OUTLINE);
    px(ctx, bx + 1, by - 2, 3, 2, shoes);
    px(ctx, bx + 1, by - 2, 2, 1, shoeHi);

    if (avatar === "messi" && motion && working && Math.floor(t * 6) % 2 === 0) {
      px(ctx, lx, ly, 1, 1, "#FFFFFF");
    }
  }

  if (avatar === "virgil") {
    px(ctx, bx - 5, torsoY - 3, 11, 4, OUTLINE);
    px(ctx, bx - 4, torsoY - 2, 9, 3, shirtShade);
  }

  px(ctx, bx - 5, torsoY - 1, 11, 9, OUTLINE);
  px(ctx, bx - 4, torsoY, 9, 7, shirt);
  px(ctx, bx + 2, torsoY, 3, 7, shirtShade);

  if (avatar === "messi") {
    px(ctx, bx - 4, torsoY, 9, 1, collar);
    px(ctx, bx - 4, torsoY, 1, 3, collar);
    px(ctx, bx + 4, torsoY, 1, 3, collar);
    px(ctx, bx - 1, torsoY + 2, 1, 3, "#FFE57A");
    px(ctx, bx + 1, torsoY + 2, 2, 3, "#FFE57A");
  } else if (avatar === "carmelo") {
    px(ctx, bx - 1, torsoY, 3, 3, collar);
    px(ctx, bx, torsoY + 1, 1, 4, "#A32A2E");
    px(ctx, bx - 3, torsoY + 2, 1, 1, "#E8C24A");
  } else if (avatar === "apache") {
    px(ctx, bx - 1, torsoY, 3, 2, collar);
    px(ctx, bx - 1, torsoY + 2, 1, 4, "#1F352B");
  } else if (avatar === "virgil") {
    px(ctx, bx - 2, torsoY, 5, 1, "#E2E8F0");
    px(ctx, bx - 2, torsoY + 1, 1, 2, "#F8FAFC");
    px(ctx, bx + 2, torsoY + 1, 1, 2, "#F8FAFC");
    px(ctx, bx - 3, torsoY + 3, 7, 2, collar);
    px(ctx, bx - 1, torsoY + 3, 3, 1, "#B8F23A");
    px(ctx, bx - 4, torsoY + 6, 9, 1, "#35394A");
  }

  const handCol = avatar === "virgil" ? VIRGIL_SKIN : SKIN;
  const handShade = avatar === "virgil" ? VIRGIL_SKIN_D : SKIN_D;

  if (isKeeper) {
    const reach = spec.goalieDiving ? 3 : 1;
    px(ctx, bx - 8, torsoY - reach, 3, 4, OUTLINE);
    px(ctx, bx + 6, torsoY - reach, 3, 4, OUTLINE);
    px(ctx, bx - 7, torsoY - reach + 1, 2, 2, shirt);
    px(ctx, bx + 6, torsoY - reach + 1, 2, 2, shirtShade);
    px(ctx, bx - 8, torsoY - reach - 1, 3, 2, "#F8FAFC");
    px(ctx, bx + 6, torsoY - reach - 1, 3, 2, "#F8FAFC");
    px(ctx, bx - 7, torsoY - reach + 1, 2, 1, "#3ECF8E");
    px(ctx, bx + 6, torsoY - reach + 1, 2, 1, "#3ECF8E");
  } else if (sitting && avatar === "virgil" && working) {
    const lift = Math.round((spec.basketArmRaise ?? 0.5) * 6);
    const armY = torsoY - lift;
    px(ctx, bx - 6, armY, 2, 6, OUTLINE);
    px(ctx, bx + 5, armY, 2, 6, OUTLINE);
    px(ctx, bx - 5, armY + 2, 1, 3, shirt);
    px(ctx, bx + 5, armY + 2, 1, 3, shirtShade);
    px(ctx, bx - 5, armY + 1, 1, 1, handCol);
    px(ctx, bx + 5, armY + 1, 1, 1, handShade);
  } else {
    const armY = torsoY + 1 - typing;
    px(ctx, bx - 6, armY, 2, 5, OUTLINE);
    px(ctx, bx + 5, armY + typing, 2, 5, OUTLINE);
    px(ctx, bx - 5, armY + 1, 1, 3, shirt);
    px(ctx, bx + 5, armY + 1 + typing, 1, 3, shirtShade);
    px(ctx, bx - 5, armY + 4, 1, 1, handCol);
    px(ctx, bx + 5, armY + 4 + typing, 1, 1, handShade);
  }

  if (avatar === "apache") {
    drawApacheDogHead(ctx, bx, headY, false, t, motion);
  } else if (avatar === "carmelo") {
    drawCarmeloHead(
      ctx,
      bx,
      headY,
      motion && Math.floor(t * 2) % 9 === 0,
      sitting || working,
      t,
      motion,
    );
  } else if (avatar === "messi") {
    drawMessiHead(ctx, bx, headY);
  } else if (avatar === "virgil") {
    drawVirgilHead(ctx, bx, headY);
  } else {
    drawClassicHead(ctx, bx, headY);
  }

  drawStatusIndicator(ctx, bx, avatar === "virgil" ? headY - 4 : headY, status, t, motion);
}

function drawMessiHead(ctx: CanvasRenderingContext2D, bx: number, headY: number) {
  px(ctx, bx - 5, headY - 1, 11, 11, OUTLINE);
  px(ctx, bx - 4, headY, 9, 9, SKIN);
  px(ctx, bx + 3, headY + 1, 2, 7, SKIN_D);
  px(ctx, bx - 4, headY - 1, 9, 3, "#362015");
  px(ctx, bx - 5, headY, 2, 4, "#362015");
  px(ctx, bx + 4, headY, 1, 3, "#26150D");
  px(ctx, bx - 2, headY + 3, 1, 2, OUTLINE);
  px(ctx, bx + 1, headY + 3, 1, 2, OUTLINE);
  px(ctx, bx - 3, headY + 6, 7, 3, "#4A2E1E");
  px(ctx, bx - 1, headY + 7, 3, 1, "#D88966");
}

function drawVirgilHead(ctx: CanvasRenderingContext2D, bx: number, headY: number) {
  const AFRO = "#16131E";
  const AFRO_M = "#2A2438";
  const AFRO_H = "#3D3550";

  px(ctx, bx - 6, headY - 6, 13, 3, OUTLINE);
  px(ctx, bx - 7, headY - 4, 15, 7, OUTLINE);
  px(ctx, bx - 5, headY - 5, 11, 5, AFRO);
  px(ctx, bx - 6, headY - 3, 13, 5, AFRO);
  px(ctx, bx - 4, headY - 4, 3, 2, AFRO_M);
  px(ctx, bx + 1, headY - 4, 3, 2, AFRO_M);
  px(ctx, bx - 2, headY - 5, 3, 1, AFRO_H);
  px(ctx, bx - 5, headY - 2, 2, 2, AFRO_M);
  px(ctx, bx + 4, headY - 2, 2, 2, AFRO_H);

  px(ctx, bx - 5, headY + 1, 11, 9, OUTLINE);
  px(ctx, bx - 4, headY + 1, 9, 8, VIRGIL_SKIN);
  px(ctx, bx + 3, headY + 2, 2, 6, VIRGIL_SKIN_D);
  px(ctx, bx - 5, headY + 1, 1, 4, AFRO);
  px(ctx, bx + 4, headY + 1, 1, 4, AFRO);

  px(ctx, bx - 3, headY + 2, 2, 1, "#16131E");
  px(ctx, bx + 1, headY + 2, 2, 1, "#16131E");
  px(ctx, bx - 2, headY + 3, 1, 2, OUTLINE);
  px(ctx, bx + 1, headY + 3, 1, 2, OUTLINE);
  px(ctx, bx - 2, headY + 3, 1, 1, "#FFFFFF");
  px(ctx, bx + 1, headY + 3, 1, 1, "#FFFFFF");

  px(ctx, bx - 1, headY + 7, 3, 1, "#1E1824");
  px(ctx, bx, headY + 6, 1, 1, "#70422B");
  px(ctx, bx - 5, headY + 5, 1, 1, "#F5C518");
}

function drawApacheDogHead(
  ctx: CanvasRenderingContext2D,
  bx: number,
  headY: number,
  playingWithPlush = false,
  t = 0,
  motion = false,
) {
  const WHITE_FUR = "#F7F5F0";
  const WHITE_FUR_D = "#DCD7CC";
  const BLACK_MASK = "#1E1A1B";
  const TAN = "#D68942";

  px(ctx, bx - 6, headY - 2, 3, 5, OUTLINE);
  px(ctx, bx + 4, headY - 2, 3, 5, OUTLINE);
  px(ctx, bx - 5, headY - 1, 2, 4, BLACK_MASK);
  px(ctx, bx + 4, headY - 1, 2, 4, BLACK_MASK);

  px(ctx, bx - 5, headY - 1, 11, 11, OUTLINE);
  px(ctx, bx - 4, headY, 9, 9, WHITE_FUR);
  px(ctx, bx + 3, headY + 2, 2, 6, WHITE_FUR_D);

  px(ctx, bx - 4, headY, 4, 5, BLACK_MASK);
  px(ctx, bx + 1, headY, 4, 5, BLACK_MASK);
  px(ctx, bx, headY + 1, 1, 4, WHITE_FUR);

  px(ctx, bx - 3, headY + 1, 2, 1, TAN);
  px(ctx, bx + 2, headY + 1, 2, 1, TAN);
  px(ctx, bx - 4, headY + 5, 2, 1, TAN);
  px(ctx, bx + 3, headY + 5, 2, 1, TAN);

  px(ctx, bx - 2, headY + 3, 1, 2, OUTLINE);
  px(ctx, bx + 1, headY + 3, 1, 2, OUTLINE);
  px(ctx, bx - 2, headY + 3, 1, 1, "#FFFFFF");
  px(ctx, bx + 1, headY + 3, 1, 1, "#FFFFFF");

  px(ctx, bx - 3, headY + 5, 7, 4, WHITE_FUR);
  px(ctx, bx - 1, headY + 5, 3, 2, "#120F0E");
  px(ctx, bx, headY + 5, 1, 1, "#524946");

  if (playingWithPlush) {
    const wiggle = motion ? Math.round(Math.sin(t * 14)) : 0;
    const py = headY + 7 + wiggle;
    px(ctx, bx + 1, py - 1, 6, 5, OUTLINE);
    px(ctx, bx + 2, py, 4, 3, "#F59E0B");
    px(ctx, bx + 1, py - 2, 2, 2, "#FBBF24");
    px(ctx, bx + 4, py - 2, 2, 2, "#FBBF24");
    px(ctx, bx + 3, py + 1, 1, 1, "#18181B");
    px(ctx, bx + 4, py + 1, 2, 1, "#FEF3C7");
    if (motion && Math.floor(t * 8) % 2 === 0) {
      px(ctx, bx + 7, py - 1, 1, 1, "#FFFFFF");
      px(ctx, bx + 7, py + 3, 1, 1, "#FFE135");
    }
  } else {
    px(ctx, bx, headY + 7, 2, 1, "#E86B78");
  }
}

function drawApacheAllFours(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  spec: CharacterRenderSpec,
) {
  const { t, motion, status } = spec;
  const dir = spec.dogDir ?? 1;
  const running = Boolean(spec.dogRunning);
  const chewing = Boolean(spec.dogChewing);

  const shirt = "#355E4B";
  const shirtShade = "#244234";
  const collar = "#E6A85C";
  const pants = "#2B3242";
  const shoes = "#E8E4DC";

  const stride = running && motion ? Math.round(Math.sin(t * 14) * 2) : 0;
  const headBob = chewing && motion ? Math.round(Math.sin(t * 12)) : 0;
  const headShake = chewing && motion ? Math.round(Math.cos(t * 11)) : 0;

  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(dir, 1);

  px(ctx, -11 + stride, -9, 4, 7, OUTLINE);
  px(ctx, -10 + stride, -8, 2, 5, pants);
  px(ctx, -13 + stride, -4, 4, 3, OUTLINE);
  px(ctx, -12 + stride, -3, 3, 2, shoes);

  px(ctx, -7 - stride, -9, 4, 7, OUTLINE);
  px(ctx, -6 - stride, -8, 2, 5, shade(pants, -0.18));
  px(ctx, -9 - stride, -4, 4, 3, OUTLINE);
  px(ctx, -8 - stride, -3, 3, 2, "#D2CEC4");

  px(ctx, -8, -14, 14, 8, OUTLINE);
  px(ctx, -7, -13, 12, 6, shirt);
  px(ctx, -7, -9, 12, 2, shirtShade);
  px(ctx, 2, -13, 3, 2, collar);

  px(ctx, 2 - stride, -8, 3, 8, OUTLINE);
  px(ctx, 3 - stride, -7, 1, 5, shirt);
  px(ctx, 3 - stride, -2, 2, 2, SKIN);

  px(ctx, 5 + stride, -8, 3, 8, OUTLINE);
  px(ctx, 6 + stride, -7, 1, 5, shirtShade);
  px(ctx, 6 + stride, -2, 2, 2, SKIN_D);

  const headX = 7 + headShake;
  const headY = (chewing ? -17 : -20) + headBob;
  drawApacheDogHead(ctx, headX, headY, chewing, t, motion);

  ctx.restore();
  drawStatusIndicator(ctx, bx + dir * 6, by - 22, status, t, motion);
}

function drawCarmeloHead(
  ctx: CanvasRenderingContext2D,
  bx: number,
  headY: number,
  glint: boolean,
  smokingCigar = false,
  t = 0,
  motion = false,
) {
  const HAIR = "#E4E7ED";
  const HAIR_D = "#B4BAC6";

  px(ctx, bx - 5, headY - 1, 11, 11, OUTLINE);
  px(ctx, bx - 4, headY, 9, 9, SKIN);
  px(ctx, bx - 4, headY, 9, 2, HAIR);
  px(ctx, bx - 5, headY + 1, 2, 4, HAIR);
  px(ctx, bx + 4, headY + 1, 1, 4, HAIR_D);

  px(ctx, bx - 4, headY + 3, 4, 3, "#2A2B34");
  px(ctx, bx + 1, headY + 3, 4, 3, "#2A2B34");
  px(ctx, bx, headY + 4, 1, 1, "#C9A030");
  px(ctx, bx - 3, headY + 4, 2, 1, glint ? "#FFFFFF" : "#CBE7FF");
  px(ctx, bx + 2, headY + 4, 2, 1, glint ? "#FFFFFF" : "#CBE7FF");
  px(ctx, bx - 2, headY + 4, 1, 1, OUTLINE);
  px(ctx, bx + 2, headY + 4, 1, 1, OUTLINE);

  px(ctx, bx - 3, headY + 6, 1, 1, "#E69588");
  px(ctx, bx + 3, headY + 6, 1, 1, "#E69588");

  px(ctx, bx - 2, headY + 7, 5, 1, HAIR);
  px(ctx, bx - 1, headY + 8, 3, 1, HAIR_D);

  if (smokingCigar) {
    const puff = motion && Math.sin(t * 2.4) > 0.35;
    px(ctx, bx + 1, headY + 7, 5, 2, OUTLINE);
    px(ctx, bx + 1, headY + 7, 4, 1, "#6E3B1F");
    px(ctx, bx + 2, headY + 7, 1, 1, "#E8C24A");
    px(ctx, bx + 5, headY + 7, 1, 1, puff ? "#FFE135" : "#FF6A1A");

    if (motion) {
      const drift = Math.floor(t * 2.5) % 8;
      const sx = bx + 6 + Math.round(Math.sin(t * 2 + drift) * 1);
      const sy = headY + 5 - drift;
      px(ctx, sx, sy, 2, 1, "rgba(235,240,248,0.65)");
      px(ctx, sx + 1, sy - 3, 2, 1, "rgba(235,240,248,0.42)");
      px(ctx, sx, sy - 6, 1, 1, "rgba(235,240,248,0.24)");
    } else {
      px(ctx, bx + 6, headY + 4, 2, 1, "rgba(235,240,248,0.55)");
      px(ctx, bx + 7, headY + 1, 1, 1, "rgba(235,240,248,0.35)");
    }
  }
}

function drawClassicHead(ctx: CanvasRenderingContext2D, bx: number, headY: number) {
  px(ctx, bx - 5, headY - 1, 11, 11, OUTLINE);
  px(ctx, bx - 4, headY, 9, 9, SKIN);
  px(ctx, bx - 4, headY - 1, 9, 3, "#2D2A36");
  px(ctx, bx - 2, headY + 3, 1, 2, OUTLINE);
  px(ctx, bx + 1, headY + 3, 1, 2, OUTLINE);
}

export function drawCharacterPortrait(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  scale: number,
  spec: CharacterRenderSpec,
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(bx, by);
  ctx.scale(scale, scale);
  drawHumanBody(ctx, 0, 0, spec);
  ctx.restore();
}

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  f: Frame,
  spec: CharacterRenderSpec,
) {
  drawShadow(ctx, f, spec.x + 0.5, spec.y + 0.5, spec.z, spec.avatar);
  const [sx, sy] = P(f, spec.x + 0.5, spec.y + 0.5, spec.z);
  const bx = Math.round(sx);
  const by = Math.round(sy);
  const scale = spec.avatar === "messi" ? 1.18 : 1.38;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(bx, by);
  ctx.scale(scale, scale);
  drawHumanBody(ctx, 0, 0, spec);
  ctx.restore();
}

export function drawNameTag(
  ctx: CanvasRenderingContext2D,
  f: Frame,
  spec: CharacterRenderSpec,
) {
  const heightZ =
    spec.pose === "dog_play"
      ? 33
      : spec.avatar === "messi"
        ? 40
        : spec.avatar === "virgil"
          ? 49
          : spec.avatar === "apache"
            ? 47
            : 45;
  const [sx, sy] = P(f, spec.x + 0.5, spec.y + 0.5, spec.z + heightZ);
  const label = spec.name;
  ctx.save();
  ctx.font = "600 9px ui-sans-serif, system-ui, -apple-system, sans-serif";
  const tw = Math.ceil(ctx.measureText(label).width);
  const padX = 5;
  const w = tw + padX * 2 + 7;
  const h = 14;
  const x = Math.round(sx - w / 2);
  const y = Math.round(sy - h);

  ctx.fillStyle = "rgba(20, 22, 28, 0.86)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  const dotColor =
    spec.status === "trabajando"
      ? "#3ECF8E"
      : spec.status === "te_necesita"
        ? "#FFE135"
        : spec.status === "espera"
          ? "#60A5FA"
          : spec.status === "fallo"
            ? "#FF4433"
            : spec.status === "sin_senal"
              ? "#6B7280"
              : "#CBD5E1";

  ctx.fillStyle = dotColor;
  ctx.fillRect(x + 4, y + 5, 4, 4);

  ctx.fillStyle = "#F8FAFC";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + 10, y + h / 2 + 0.5);
  ctx.restore();
}
