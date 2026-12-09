import type { AgentPresenceItem, ResolvedAvatar } from "./presence";
import type { RoomState } from "./types";

export type PlacementLocation =
  | { kind: "soccer" }
  | { kind: "goalkeeper" }
  | { kind: "dog_play" }
  | { kind: "desk"; pieceId: string; x: number; y: number; z: number }
  | { kind: "sofa"; pieceId: string; x: number; y: number; z: number; facing: 0 | 1 | 2 | 3 }
  | { kind: "kitchen"; pieceId: string; x: number; y: number; z: number; facing: 0 | 1 | 2 | 3 };

export interface PlacedAgent {
  externalAgentId: string;
  name: string;
  avatar: ResolvedAvatar;
  status: RoomState;
  activityLabel: string;
  location: PlacementLocation;
}

const DESK_SLOTS: Array<{ pieceId: string; x: number; y: number; z: number }> = [
  { pieceId: "desk1", x: 10, y: 3, z: 11 },
  { pieceId: "desk2", x: 13, y: 3, z: 11 },
  { pieceId: "desk3", x: 10, y: 7, z: 11 },
  { pieceId: "desk4", x: 13, y: 7, z: 11 },
];

const SOFA_SLOTS: Array<{ x: number; y: number; z: number; facing: 0 | 1 | 2 | 3 }> = [
  { x: 5, y: 5, z: 12, facing: 3 },
  { x: 7, y: 6, z: 12, facing: 3 },
  { x: 8, y: 6, z: 12, facing: 3 },
  { x: 6, y: 6, z: 12, facing: 3 },
];

const KITCHEN_SLOTS: Array<{ x: number; y: number; z: number; facing: 0 | 1 | 2 | 3 }> = [
  { x: 1, y: 2, z: 0, facing: 0 },
  { x: 1, y: 4, z: 0, facing: 2 },
];

function preferredDeskIndex(avatar: ResolvedAvatar, fallbackIdx: number): number {
  if (avatar === "apache") return 0;
  if (avatar === "virgil") return 1;
  if (avatar === "carmelo") return 2;
  if (avatar === "messi") return 3;
  return fallbackIdx % DESK_SLOTS.length;
}

export function placeRoomAgents(agents: AgentPresenceItem[]): {
  placed: PlacedAgent[];
  showSoccerCorner: boolean;
  messiWorking: boolean;
  hasGoalkeeper: boolean;
  showBasketballHoop: boolean;
  virgilWorking: boolean;
} {
  const visible = agents.filter((a) => a.visibleInRoom);
  const usedDesks = new Set<string>();
  let sofaCursor = 0;
  let kitchenCursor = 0;

  const showSoccerCorner = visible.some((a) => a.resolvedAvatar === "messi");
  const messiWorking = visible.some(
    (a) => a.resolvedAvatar === "messi" && a.effectiveStatus === "trabajando",
  );
  const showBasketballHoop = visible.some((a) => a.resolvedAvatar === "virgil");
  const virgilWorking = visible.some(
    (a) => a.resolvedAvatar === "virgil" && a.effectiveStatus === "trabajando",
  );
  const virgilUsesDesk = visible.some(
    (a) =>
      a.resolvedAvatar === "virgil" &&
      (a.effectiveStatus === "trabajando" ||
        a.effectiveStatus === "espera" ||
        a.effectiveStatus === "te_necesita" ||
        a.effectiveStatus === "fallo"),
  );
  if (virgilUsesDesk) {
    usedDesks.add("desk2");
  }

  const goalkeeperCandidate = messiWorking
    ? visible.find(
        (a) => a.resolvedAvatar !== "messi" && a.effectiveStatus === "sin_encargo",
      )
    : undefined;
  const goalkeeperId = goalkeeperCandidate?.externalAgentId ?? null;

  let virgilAssigned = false;

  const placed: PlacedAgent[] = [];

  for (let i = 0; i < visible.length; i++) {
    const agent = visible[i];
    const avatar = agent.resolvedAvatar;
    const status = agent.effectiveStatus;

    if (avatar === "messi" && status === "trabajando") {
      placed.push({
        externalAgentId: agent.externalAgentId,
        name: agent.name,
        avatar,
        status,
        activityLabel: agent.activityLabel || "Tirando penaltis",
        location: { kind: "soccer" },
      });
      continue;
    }

    if (avatar === "apache" && status === "trabajando") {
      placed.push({
        externalAgentId: agent.externalAgentId,
        name: agent.name,
        avatar,
        status,
        activityLabel: agent.activityLabel || "Jugando con su peluche",
        location: { kind: "dog_play" },
      });
      continue;
    }

    if (goalkeeperId && agent.externalAgentId === goalkeeperId) {
      placed.push({
        externalAgentId: agent.externalAgentId,
        name: agent.name,
        avatar,
        status,
        activityLabel:
          agent.activityLabel && agent.activityLabel !== "Libre"
            ? agent.activityLabel
            : "Parando penaltis a Messi",
        location: { kind: "goalkeeper" },
      });
      continue;
    }

    if (
      status === "trabajando" ||
      status === "espera" ||
      status === "te_necesita" ||
      status === "fallo"
    ) {
      const start = preferredDeskIndex(avatar, i);
      let chosen = DESK_SLOTS[start];
      if (avatar === "virgil" && !virgilAssigned) {
        chosen = DESK_SLOTS[1];
        virgilAssigned = true;
      } else {
        for (let offset = 0; offset < DESK_SLOTS.length; offset++) {
          const candidate = DESK_SLOTS[(start + offset) % DESK_SLOTS.length];
          if (!usedDesks.has(candidate.pieceId)) {
            chosen = candidate;
            usedDesks.add(candidate.pieceId);
            break;
          }
        }
      }
      placed.push({
        externalAgentId: agent.externalAgentId,
        name: agent.name,
        avatar,
        status,
        activityLabel: agent.activityLabel,
        location: {
          kind: "desk",
          pieceId: chosen.pieceId,
          x: chosen.x,
          y: chosen.y,
          z: chosen.z,
        },
      });
      continue;
    }

    if (avatar === "messi" && status === "sin_encargo" && kitchenCursor < KITCHEN_SLOTS.length) {
      const spot = KITCHEN_SLOTS[kitchenCursor++];
      placed.push({
        externalAgentId: agent.externalAgentId,
        name: agent.name,
        avatar,
        status,
        activityLabel: agent.activityLabel || "Tomando café",
        location: { kind: "kitchen", pieceId: "kitchen", ...spot },
      });
      continue;
    }

    if (sofaCursor < SOFA_SLOTS.length) {
      const spot = SOFA_SLOTS[sofaCursor++];
      placed.push({
        externalAgentId: agent.externalAgentId,
        name: agent.name,
        avatar,
        status,
        activityLabel: agent.activityLabel,
        location: { kind: "sofa", pieceId: "sofa", ...spot },
      });
    } else {
      const spot = KITCHEN_SLOTS[kitchenCursor % KITCHEN_SLOTS.length];
      kitchenCursor++;
      placed.push({
        externalAgentId: agent.externalAgentId,
        name: agent.name,
        avatar,
        status,
        activityLabel: agent.activityLabel,
        location: { kind: "kitchen", pieceId: "kitchen", ...spot },
      });
    }
  }

  return {
    placed,
    showSoccerCorner,
    messiWorking,
    hasGoalkeeper: goalkeeperId !== null,
    showBasketballHoop,
    virgilWorking,
  };
}
