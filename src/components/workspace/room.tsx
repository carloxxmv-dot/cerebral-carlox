"use client";
import { useEffect, useMemo, useRef } from "react";
import { EMPTY_ROOM } from "@/lib/agentes/layout";
import { DAYLIGHT } from "@/lib/agentes/daylight";
import type { AgentPresenceItem } from "@/lib/agentes/presence";
import { placeRoomAgents } from "@/lib/agentes/placement";
import type { RoomState } from "@/lib/agentes/types";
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
import {
  drawCharacter,
  drawNameTag,
  type CharacterRenderSpec,
} from "@/components/agentes/room/characters";
import {
  GOALKEEPER_BASE_POS,
  GOAL_POS,
  MESSI_STRIKE_POS,
  drawSoccerBall,
  drawSoccerGoal,
  drawSoccerTurf,
  soccerAnimState,
} from "@/components/agentes/room/soccer";
import {
  HOOP_POS,
  basketballAnimState,
  drawBasketball,
  drawBasketballHoop,
} from "@/components/agentes/room/basketball";
import { dogPlayAnimState, drawPlushToy } from "@/components/agentes/room/dog-play";

export function AgentRoom({ agents = [] }: { agents?: AgentPresenceItem[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const staticLayerRef = useRef<HTMLCanvasElement | null>(null);
  const agentsRef = useRef<AgentPresenceItem[]>(agents);
  agentsRef.current = agents;

  const summaryLabel = useMemo(() => {
    const visible = agents.filter((a) => a.visibleInRoom);
    if (!visible.length) {
      return "Sala isométrica con puestos disponibles para tus agentes";
    }
    return `Salón en vivo con ${visible.map((a) => a.name).join(", ")}`;
  }, [agents]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const layout = EMPTY_ROOM;
    const f = frameFor(layout.width, layout.depth);
    canvas.width = f.width;
    canvas.height = f.height;

    if (!staticLayerRef.current) {
      const layer = document.createElement("canvas");
      layer.width = f.width;
      layer.height = f.height;
      const staticCtx = layer.getContext("2d");
      if (staticCtx) drawStatic(staticCtx, f, layout);
      staticLayerRef.current = layer;
    }

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const motion = !reduceMotion;

    const sortedFurniture = [...layout.pieces]
      .filter((p) => p.type !== "rug")
      .sort((a, b) => a.x + a.y - b.x - b.y);
    const rugs = layout.pieces.filter((p) => p.type === "rug");

    let rafId = 0;
    let lastDrawMs = 0;
    const startMs = performance.now();

    const renderFrame = (nowMs: number) => {
      const t = (nowMs - startMs) / 1000;
      const {
        placed,
        showSoccerCorner,
        messiWorking,
        hasGoalkeeper,
        showBasketballHoop,
        virgilWorking,
      } = placeRoomAgents(agentsRef.current);

      const seatState = new Map<string, RoomState>();
      const busy = new Set<string>();
      const deskOccupants = new Map<string, CharacterRenderSpec>();
      const sofaOccupants: CharacterRenderSpec[] = [];
      const standingActors: Array<{
        depth: number;
        draw: () => void;
      }> = [];
      const allTags: CharacterRenderSpec[] = [];

      const soccerAnim = soccerAnimState(
        t,
        messiWorking,
        motion,
        hasGoalkeeper,
      );
      const basketballAnim = basketballAnimState(t, virgilWorking, motion);
      const hasDogPlay = placed.some((p) => p.location.kind === "dog_play");
      const dogAnim = dogPlayAnimState(t, motion);

      for (const item of placed) {
        if (item.location.kind === "desk") {
          seatState.set(item.location.pieceId, item.status);
          busy.add(item.location.pieceId);
          const spec: CharacterRenderSpec = {
            id: item.externalAgentId,
            name: item.name,
            avatar: item.avatar,
            status: item.status,
            x: item.location.x,
            y: item.location.y,
            z: item.location.z,
            pose: "sit",
            facing: 3,
            basketArmRaise:
              item.avatar === "virgil" && item.status === "trabajando"
                ? basketballAnim.armRaise
                : undefined,
            t,
            motion,
          };
          deskOccupants.set(item.location.pieceId, spec);
          allTags.push(spec);
          continue;
        }

        if (item.location.kind === "sofa") {
          if (item.status !== "sin_senal") busy.add("sofa");
          const spec: CharacterRenderSpec = {
            id: item.externalAgentId,
            name: item.name,
            avatar: item.avatar,
            status: item.status,
            x: item.location.x,
            y: item.location.y,
            z: item.location.z,
            pose: "sit",
            facing: item.location.facing,
            t,
            motion,
          };
          sofaOccupants.push(spec);
          allTags.push(spec);
          continue;
        }

        if (item.location.kind === "kitchen") {
          if (item.status !== "sin_senal") busy.add("kitchen");
          const spec: CharacterRenderSpec = {
            id: item.externalAgentId,
            name: item.name,
            avatar: item.avatar,
            status: item.status,
            x: item.location.x,
            y: item.location.y,
            z: item.location.z,
            pose: "stand",
            facing: item.location.facing,
            t,
            motion,
          };
          standingActors.push({
            depth: spec.x + spec.y,
            draw: () => drawCharacter(ctx, f, spec),
          });
          allTags.push(spec);
          continue;
        }

        if (item.location.kind === "dog_play") {
          const spec: CharacterRenderSpec = {
            id: item.externalAgentId,
            name: item.name,
            avatar: item.avatar,
            status: item.status,
            x: dogAnim.dogX,
            y: dogAnim.dogY,
            z: dogAnim.dogZ,
            pose: "dog_play",
            facing: 3,
            dogDir: dogAnim.dir,
            dogRunning: dogAnim.running,
            dogChewing: dogAnim.chewing,
            t,
            motion,
          };
          standingActors.push({
            depth: spec.x + spec.y + 0.5,
            draw: () => drawCharacter(ctx, f, spec),
          });
          allTags.push(spec);
          continue;
        }

        if (item.location.kind === "goalkeeper") {
          const spec: CharacterRenderSpec = {
            id: item.externalAgentId,
            name: item.name,
            avatar: item.avatar,
            status: item.status,
            x: GOALKEEPER_BASE_POS.x - 0.5,
            y: GOALKEEPER_BASE_POS.y + soccerAnim.goalieOffsetY - 0.5,
            z: soccerAnim.goalieJumpZ,
            pose: "goalkeeper",
            facing: 0,
            goalieDiving: soccerAnim.goalieDiving,
            t,
            motion,
          };
          standingActors.push({
            depth: spec.x + spec.y + 0.5,
            draw: () => drawCharacter(ctx, f, spec),
          });
          allTags.push(spec);
          continue;
        }

        const spec: CharacterRenderSpec = {
          id: item.externalAgentId,
          name: item.name,
          avatar: item.avatar,
          status: item.status,
          x: MESSI_STRIKE_POS.x - 0.5,
          y: MESSI_STRIKE_POS.y - 0.5,
          z: 0,
          pose: "kick",
          facing: 2,
          kickWindup: soccerAnim.windup,
          kicking: soccerAnim.kicking,
          t,
          motion,
        };
        standingActors.push({
          depth: spec.x + spec.y + 0.5,
          draw: () => drawCharacter(ctx, f, spec),
        });
        allTags.push(spec);
      }

      if (hasDogPlay && !dogAnim.plushInMouth) {
        standingActors.push({
          depth:
            dogAnim.plushX +
            dogAnim.plushY +
            (dogAnim.plushZ > 12 ? 12 : 0.4),
          draw: () => drawPlushToy(ctx, f, dogAnim, t, motion),
        });
      }

      if (showBasketballHoop) {
        standingActors.push({
          depth: HOOP_POS.x + HOOP_POS.y,
          draw: () => drawBasketballHoop(ctx, f, basketballAnim),
        });
        if (basketballAnim.ballVisible) {
          standingActors.push({
            depth:
              basketballAnim.ballZ > 45
                ? 25
                : basketballAnim.ballX + basketballAnim.ballY,
            draw: () => drawBasketball(ctx, f, basketballAnim),
          });
        }
      }

      if (showSoccerCorner) {
        standingActors.push({
          depth: GOAL_POS.xBack + GOAL_POS.y0,
          draw: () => drawSoccerGoal(ctx, f, soccerAnim),
        });
        standingActors.push({
          depth: soccerAnim.ballX + soccerAnim.ballY,
          draw: () => drawSoccerBall(ctx, f, soccerAnim),
        });
      }

      const d: DrawCtx = {
        ctx,
        f,
        t,
        motion,
        seatState,
        busy,
      };

      ctx.clearRect(0, 0, f.width, f.height);
      drawView(ctx, f, layout, t, motion, DAYLIGHT);
      if (staticLayerRef.current) {
        ctx.drawImage(staticLayerRef.current, 0, 0);
      }

      for (const p of rugs) drawRug(ctx, f, p);
      if (showSoccerCorner) drawSoccerTurf(ctx, f);

      type RenderOp = { depth: number; order: number; draw: () => void };
      const ops: RenderOp[] = [];
      let seq = 0;

      for (const p of sortedFurniture) {
        ops.push({
          depth: p.x + p.y,
          order: seq++,
          draw: () => {
            if (p.type === "tv") drawWallTv(d, p);
            DRAW[p.type]?.(d, p);
            for (const ch of chairsOf(p)) {
              drawChair(d, ch, "base");
              const seated = deskOccupants.get(p.id);
              if (seated && ch.pieceId === p.id) {
                drawCharacter(ctx, f, seated);
              }
              drawChair(d, ch, "back");
            }
            if (p.type === "sofa") {
              const sortedSofa = [...sofaOccupants].sort(
                (a, b) => a.x + a.y - (b.x + b.y),
              );
              for (const s of sortedSofa) drawCharacter(ctx, f, s);
            }
            FRONT[p.type]?.(d, p);
          },
        });
      }

      for (const actor of standingActors) {
        ops.push({
          depth: actor.depth,
          order: seq++,
          draw: actor.draw,
        });
      }

      ops.sort((a, b) => a.depth - b.depth || a.order - b.order);
      for (const op of ops) op.draw();

      drawAmbient(ctx, f, layout, DAYLIGHT);

      for (const tag of allTags) {
        drawNameTag(ctx, f, tag);
      }
    };

    const loop = (now: number) => {
      if (!motion) {
        renderFrame(now);
        return;
      }
      if (now - lastDrawMs >= 66) {
        lastDrawMs = now;
        renderFrame(now);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    renderFrame(performance.now());
    if (motion) {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="cc-room"
      role="img"
      aria-label={summaryLabel}
    />
  );
}

export function EmptyRoom() {
  return <AgentRoom />;
}
