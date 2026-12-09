import assert from "node:assert/strict";
import test from "node:test";
import {
  HEARTBEAT_TIMEOUT_MS,
  computeEffectiveStatus,
  parseSyncPayload,
  resolveAvatar,
  summarizeRoomPresence,
  type AgentPresenceItem,
} from "../src/lib/agentes/presence";
import { placeRoomAgents } from "../src/lib/agentes/placement";

function makeAgent(
  overrides: Partial<AgentPresenceItem> & { externalAgentId: string; name: string },
): AgentPresenceItem {
  const avatar = overrides.avatar ?? "auto";
  const status = overrides.status ?? "sin_encargo";
  return {
    role: "",
    avatar,
    resolvedAvatar: overrides.resolvedAvatar ?? resolveAvatar(overrides.name, avatar),
    visibleInRoom: overrides.visibleInRoom ?? true,
    status,
    effectiveStatus: overrides.effectiveStatus ?? status,
    activityLabel: overrides.activityLabel ?? "",
    lastHeartbeatAt: overrides.lastHeartbeatAt ?? new Date().toISOString(),
    updatedAt: overrides.updatedAt ?? new Date().toISOString(),
    ...overrides,
  };
}

test("resolveAvatar detects Messi, Apache, Carmelo, and Virgil automatically", () => {
  assert.equal(resolveAvatar("Messi", "auto"), "messi");
  assert.equal(resolveAvatar("Apache", "auto"), "apache");
  assert.equal(resolveAvatar("Carmelo", "auto"), "carmelo");
  assert.equal(resolveAvatar("Virgil", "auto"), "virgil");
  assert.equal(resolveAvatar("Otro agente", "auto"), "classic");
  assert.equal(resolveAvatar("Messi", "carmelo"), "carmelo");
});

test("computeEffectiveStatus marks stale heartbeats as sin_senal", () => {
  const now = Date.UTC(2026, 11, 9, 10, 0, 0);
  const fresh = new Date(now - 5_000).toISOString();
  const stale = new Date(now - HEARTBEAT_TIMEOUT_MS - 1_000).toISOString();

  assert.equal(computeEffectiveStatus("trabajando", fresh, now), "trabajando");
  assert.equal(computeEffectiveStatus("trabajando", stale, now), "sin_senal");
  assert.equal(computeEffectiveStatus("sin_encargo", "invalid-date", now), "sin_senal");
});

test("parseSyncPayload validates and deduplicates incoming agent payloads", () => {
  const parsed = parseSyncPayload({
    agents: [
      {
        externalAgentId: "agent-1",
        name: "Messi",
        role: "Personal",
        status: "trabajando",
        activityLabel: "En turno activo",
      },
      {
        externalAgentId: "agent-1",
        name: "Messi duplicado",
        status: "sin_encargo",
      },
      {
        externalAgentId: "agent-2",
        name: "Apache",
        status: "desconocido",
      },
    ],
  });

  assert.equal(parsed.agents.length, 2);
  assert.equal(parsed.agents[0].status, "trabajando");
  assert.equal(parsed.agents[1].status, "sin_senal");
  assert.throws(() => parseSyncPayload({ agents: [{ name: "Sin ID" }] }));
});

test("placeRoomAgents places Messi on soccer, Apache playing with toy, Carmelo at desk, and an idle agent as goalkeeper", () => {
  const workingSet = placeRoomAgents([
    makeAgent({
      externalAgentId: "m",
      name: "Messi",
      effectiveStatus: "trabajando",
    }),
    makeAgent({
      externalAgentId: "a",
      name: "Apache",
      effectiveStatus: "trabajando",
    }),
    makeAgent({
      externalAgentId: "ca",
      name: "Carmelo",
      effectiveStatus: "trabajando",
    }),
    makeAgent({
      externalAgentId: "c",
      name: "Otro libre",
      effectiveStatus: "sin_encargo",
    }),
    makeAgent({
      externalAgentId: "v",
      name: "Virgil",
      effectiveStatus: "sin_encargo",
    }),
  ]);

  assert.equal(workingSet.showSoccerCorner, true);
  assert.equal(workingSet.messiWorking, true);
  assert.equal(workingSet.hasGoalkeeper, true);
  assert.equal(workingSet.placed[0].location.kind, "soccer");
  assert.equal(workingSet.placed[1].location.kind, "dog_play");
  assert.equal(workingSet.placed[2].location.kind, "desk");
  assert.equal(workingSet.placed[2].location.pieceId, "desk2");
  assert.equal(workingSet.placed[3].location.kind, "goalkeeper");
  assert.equal(workingSet.placed[4].location.kind, "sofa");

  const idleMessi = placeRoomAgents([
    makeAgent({
      externalAgentId: "m",
      name: "Messi",
      effectiveStatus: "sin_encargo",
    }),
    makeAgent({
      externalAgentId: "c",
      name: "Carmelo",
      visibleInRoom: false,
      effectiveStatus: "trabajando",
    }),
  ]);

  assert.equal(idleMessi.showSoccerCorner, true);
  assert.equal(idleMessi.messiWorking, false);
  assert.equal(idleMessi.hasGoalkeeper, false);
  assert.equal(idleMessi.placed.length, 1);
  assert.equal(idleMessi.placed[0].location.kind, "kitchen");
});

test("summarizeRoomPresence builds concise room badge summaries", () => {
  const summary = summarizeRoomPresence([
    makeAgent({ externalAgentId: "1", name: "Messi", effectiveStatus: "trabajando" }),
    makeAgent({ externalAgentId: "2", name: "Apache", effectiveStatus: "sin_encargo" }),
    makeAgent({ externalAgentId: "3", name: "Carmelo", visibleInRoom: false, effectiveStatus: "trabajando" }),
  ]);

  assert.equal(summary.visibleCount, 2);
  assert.equal(summary.workingCount, 1);
  assert.equal(summary.idleCount, 1);
  assert.equal(summary.badgeText, "1 trabajando · 1 libre");
});
