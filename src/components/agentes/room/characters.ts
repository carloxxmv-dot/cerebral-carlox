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
  pose: "sit" | "stand" | "kick";
  facing: 0 | 1 | 2 | 3;
  kickWindup?: number;
  kicking?: boolean;
  t: number;
  motion: boolean;
}

const SKIN = "#F0BA8E";
const SKIN_D = "#D4966A";

function drawShadow(ctx: CanvasRenderingContext2D, f: Frame, x: number, y: number, z: number) {
  if (z > 2) return;
  const [sx, sy] = P(f, x, y, 0);
  ctx.globalAlpha = 0.22;
  px(ctx, sx - 5, sy - 1, 11, 3, "#000000");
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
  const breath = motion && !sitting && Math.sin(t * 2.2 + spec.x) > 0.5 ? 1 : 0;
  const typing = sitting && working && motion ? Math.floor(t * 9) % 2 : 0;
  const compact = avatar === "messi" ? 2 : 0;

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
  }

  const legY = by - (sitting ? 6 : 8) + compact;
  const torsoY = legY - (8 - Math.floor(compact / 2)) - breath;
  const headY = torsoY - 10;

  if (sitting) {
    px(ctx, bx - 4, legY + 1, 9, 4, OUTLINE);
    px(ctx, bx - 3, legY + 1, 3, 3, pants);
    px(ctx, bx + 1, legY + 1, 3, 3, shade(pants, -0.15));
    px(ctx, bx - 4, legY + 4, 3, 2, shoes);
    px(ctx, bx + 1, legY + 4, 3, 2, shoes);
  } else {
    const kickOffset = spec.kicking ? 3 : spec.kickWindup ? -Math.round(spec.kickWindup * 2) : 0;
    px(ctx, bx - 4, legY, 3, 7 - compact, OUTLINE);
    px(ctx, bx + 1 + kickOffset, legY - (spec.kicking ? 1 : 0), 3, 7 - compact, OUTLINE);
    px(ctx, bx - 3, legY, 2, 5 - compact, pants);
    px(ctx, bx + 1 + kickOffset, legY - (spec.kicking ? 1 : 0), 2, 5 - compact, shade(pants, -0.15));

    px(ctx, bx - 4, by - 3, 4, 3, OUTLINE);
    px(ctx, bx - 3, by - 2, 3, 2, shoes);
    px(ctx, bx - 3, by - 2, 2, 1, shoeHi);

    const rx = bx + kickOffset;
    const ry = by - 3 - (spec.kicking ? 2 : 0);
    px(ctx, rx, ry, 4, 3, OUTLINE);
    px(ctx, rx + 1, ry + 1, 3, 2, shoes);
    px(ctx, rx + 1, ry + 1, 2, 1, shoeHi);
    if (avatar === "messi" && motion && working && Math.floor(t * 6) % 2 === 0) {
      px(ctx, rx + 3, ry, 1, 1, "#FFFFFF");
    }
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
  }

  const armY = torsoY + 1 - typing;
  px(ctx, bx - 6, armY, 2, 5, OUTLINE);
  px(ctx, bx + 5, armY + typing, 2, 5, OUTLINE);
  px(ctx, bx - 5, armY + 1, 1, 3, shirt);
  px(ctx, bx + 5, armY + 1 + typing, 1, 3, shirtShade);
  px(ctx, bx - 5, armY + 4, 1, 1, SKIN);
  px(ctx, bx + 5, armY + 4 + typing, 1, 1, SKIN_D);

  if (avatar === "apache") {
    drawApacheDogHead(ctx, bx, headY);
  } else if (avatar === "carmelo") {
    drawCarmeloHead(ctx, bx, headY, motion && Math.floor(t * 2) % 9 === 0);
  } else if (avatar === "messi") {
    drawMessiHead(ctx, bx, headY);
  } else {
    drawClassicHead(ctx, bx, headY);
  }

  drawStatusIndicator(ctx, bx, headY, status, t, motion);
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

function drawApacheDogHead(ctx: CanvasRenderingContext2D, bx: number, headY: number) {
  const FUR = "#C9894A";
  const FUR_L = "#E5AC6E";
  const FUR_D = "#8F5A2A";
  const DARK_EAR = "#241D1B";

  px(ctx, bx - 5, headY - 4, 3, 4, OUTLINE);
  px(ctx, bx + 3, headY - 4, 3, 4, OUTLINE);
  px(ctx, bx - 4, headY - 3, 2, 3, DARK_EAR);
  px(ctx, bx + 3, headY - 3, 2, 3, DARK_EAR);
  px(ctx, bx - 4, headY - 2, 1, 2, FUR_L);

  px(ctx, bx - 5, headY - 1, 11, 11, OUTLINE);
  px(ctx, bx - 4, headY, 9, 9, FUR);
  px(ctx, bx - 2, headY + 1, 5, 3, DARK_EAR);
  px(ctx, bx - 3, headY + 4, 7, 4, FUR_L);
  px(ctx, bx + 3, headY + 2, 2, 6, FUR_D);

  px(ctx, bx - 2, headY + 3, 1, 2, OUTLINE);
  px(ctx, bx + 1, headY + 3, 1, 2, OUTLINE);
  px(ctx, bx - 2, headY + 3, 1, 1, "#FFFFFF");
  px(ctx, bx + 1, headY + 3, 1, 1, "#FFFFFF");

  px(ctx, bx - 2, headY + 5, 4, 2, "#120F0E");
  px(ctx, bx - 1, headY + 5, 1, 1, "#4A4240");
  px(ctx, bx - 1, headY + 7, 2, 1, "#E86B78");
}

function drawCarmeloHead(
  ctx: CanvasRenderingContext2D,
  bx: number,
  headY: number,
  glint: boolean,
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
}

function drawClassicHead(ctx: CanvasRenderingContext2D, bx: number, headY: number) {
  px(ctx, bx - 5, headY - 1, 11, 11, OUTLINE);
  px(ctx, bx - 4, headY, 9, 9, SKIN);
  px(ctx, bx - 4, headY - 1, 9, 3, "#2D2A36");
  px(ctx, bx - 2, headY + 3, 1, 2, OUTLINE);
  px(ctx, bx + 1, headY + 3, 1, 2, OUTLINE);
}

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  f: Frame,
  spec: CharacterRenderSpec,
) {
  drawShadow(ctx, f, spec.x + 0.5, spec.y + 0.5, spec.z);
  const [sx, sy] = P(f, spec.x + 0.5, spec.y + 0.5, spec.z);
  const bx = Math.round(sx);
  const by = Math.round(sy);
  drawHumanBody(ctx, bx, by, spec);
}

export function drawNameTag(
  ctx: CanvasRenderingContext2D,
  f: Frame,
  spec: CharacterRenderSpec,
) {
  const [sx, sy] = P(f, spec.x + 0.5, spec.y + 0.5, spec.z + (spec.avatar === "messi" ? 31 : 34));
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
