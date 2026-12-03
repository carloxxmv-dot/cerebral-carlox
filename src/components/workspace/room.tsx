"use client";
import { useEffect, useRef } from "react";
import { EMPTY_ROOM } from "@/lib/agentes/layout";
import { DAYLIGHT } from "@/lib/agentes/daylight";
import { frameFor } from "@/components/agentes/room/iso";
import {
  DRAW,
  FRONT,
  chairsOf,
  drawChair,
  drawStatic,
  drawRug,
  drawView,
  drawAmbient,
  drawWallTv,
  type DrawCtx,
} from "@/components/agentes/room/pieces";
export function EmptyRoom() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const layout = EMPTY_ROOM,
      f = frameFor(layout.width, layout.depth);
    canvas.width = f.width;
    canvas.height = f.height;
    const d: DrawCtx = {
      ctx,
      f,
      t: 0,
      motion: false,
      seatState: new Map(),
      busy: new Set(),
    };
    const layer = document.createElement("canvas");
    layer.width = f.width;
    layer.height = f.height;
    const staticContext = layer.getContext("2d")!;
    drawStatic(staticContext, f, layout);
    drawView(ctx, f, layout, 0, false, DAYLIGHT);
    ctx.drawImage(layer, 0, 0);
    for (const p of layout.pieces.filter((p) => p.type === "rug"))
      drawRug(ctx, f, p);
    for (const p of [...layout.pieces]
      .filter((p) => p.type !== "rug")
      .sort((a, b) => a.x + a.y - b.x - b.y)) {
      if (p.type === "tv") drawWallTv(d, p);
      DRAW[p.type]?.(d, p);
      for (const ch of chairsOf(p)) {
        drawChair(d, ch, "base");
        drawChair(d, ch, "back");
      }
      FRONT[p.type]?.(d, p);
    }
    drawAmbient(ctx, f, layout, DAYLIGHT);
  }, []);
  return (
    <canvas
      ref={ref}
      className="cc-room"
      role="img"
      aria-label="Sala isométrica vacía con cuatro puestos disponibles para tus agentes"
    />
  );
}
