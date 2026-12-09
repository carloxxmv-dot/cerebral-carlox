"use client";
import { useEffect, useRef } from "react";
import type { ResolvedAvatar } from "@/lib/agentes/presence";
import type { RoomState } from "@/lib/agentes/types";
import { drawCharacterPortrait } from "./characters";

const BACKDROP_FOR: Record<ResolvedAvatar, string> = {
  messi: "rgba(200, 16, 46, 0.14)",
  apache: "rgba(53, 94, 75, 0.16)",
  carmelo: "rgba(44, 61, 90, 0.16)",
  virgil: "rgba(255, 106, 26, 0.14)",
  classic: "rgba(47, 107, 255, 0.14)",
};

const STATUS_DOT: Record<RoomState, string> = {
  trabajando: "#3ECF8E",
  sin_encargo: "#94A3B8",
  espera: "#60A5FA",
  te_necesita: "#FFE135",
  fallo: "#FF4433",
  sin_senal: "#475569",
};

export function AgentAvatarPortrait({
  avatar,
  name,
  status = "sin_encargo",
}: {
  avatar: ResolvedAvatar;
  name: string;
  status?: RoomState;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 72;
    const h = 88;
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    ctx.globalAlpha = 0.2;
    ctx.fillStyle = "#000000";
    ctx.fillRect(Math.round(w / 2 - 14), h - 9, 28, 4);
    ctx.globalAlpha = 1;

    drawCharacterPortrait(ctx, Math.round(w / 2), h - 8, 2.2, {
      id: `portrait-${avatar}`,
      name,
      avatar,
      status: "sin_encargo",
      x: 0,
      y: 0,
      z: 0,
      pose: "stand",
      facing: 3,
      t: 0,
      motion: false,
    });
  }, [avatar, name]);

  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-xl border border-[var(--border)] flex items-center justify-center"
      style={{
        width: 76,
        height: 92,
        background: BACKDROP_FOR[avatar],
      }}
      title={name}
    >
      <canvas
        ref={canvasRef}
        width={72}
        height={88}
        aria-label={`Imagen de ${name}`}
        style={{ width: 72, height: 88, imageRendering: "pixelated" }}
      />
      <span
        aria-hidden="true"
        className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--surface-panel)]"
        style={{ backgroundColor: STATUS_DOT[status] }}
      />
    </div>
  );
}
