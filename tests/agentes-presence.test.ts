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
import { dogPlayAnimState } from "../src/components/agentes/room/dog-play";
import { basketballAnimState } from "../src/components/agentes/room/basketball";

function makeAgent(
  overrides: Partial<AgentPresenceItem> & { externalAgentId: string; name: string },
): AgentPresenceItem {
  const avatar = overrides.avatar ?? "auto";
  const status = overrides.status ?? "sin_encargo";
  return {
    role: "",
    summary: overrides.summary ?? "",
    skills: overrides.skills ?? [],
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
        summary: "Coordina el ecosistema",
        skills: [
          { name: "openbot-data", summary: "Base compartida" },
          { name: "openbot-data", summary: "Duplicada" },
        ],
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
  assert.equal(parsed.agents[0].summary, "Coordina el ecosistema");
  assert.equal(parsed.agents[0].skills.length, 1);
  assert.equal(parsed.agents[1].status, "sin_senal");
  assert.throws(() => parseSyncPayload({ agents: [{ name: "Sin ID" }] }));
});

test("placeRoomAgents places Messi on soccer, Apache playing with toy, Virgil at desk2, Carmelo at desk3, and an idle agent as goalkeeper", () => {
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
      effectiveStatus: "trabajando",
    }),
  ]);

  assert.equal(workingSet.showSoccerCorner, true);
  assert.equal(workingSet.messiWorking, true);
  assert.equal(workingSet.hasGoalkeeper, true);
  assert.equal(workingSet.showBasketballHoop, true);
  assert.equal(workingSet.virgilWorking, true);
  assert.equal(workingSet.placed[0].location.kind, "soccer");
  assert.equal(workingSet.placed[1].location.kind, "dog_play");
  assert.equal(workingSet.placed[2].location.kind, "desk");
  assert.equal(workingSet.placed[2].location.pieceId, "desk3");
  assert.equal(workingSet.placed[3].location.kind, "goalkeeper");
  assert.equal(workingSet.placed[4].location.kind, "desk");
  assert.equal(workingSet.placed[4].location.pieceId, "desk2");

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

test("dogPlayAnimState moves Apache and plushie across the salon over time", () => {
  const s0 = dogPlayAnimState(0.1, true);
  const sRun = dogPlayAnimState(1.8, true);
  const sNext = dogPlayAnimState(6.8, true);

  assert.equal(sRun.running, true);
  assert.notDeepEqual([s0.plushX, s0.plushY], [sNext.plushX, sNext.plushY]);
  assert.notDeepEqual([s0.dogX, s0.dogY], [sRun.dogX, sRun.dogY]);
  assert.ok(sRun.dogX > 1 && sRun.dogX < 15);
  assert.ok(sRun.dogY > 1 && sRun.dogY < 11);
});

test("basketballAnimState arcs ball toward hoop when Virgil is working", () => {
  const idle = basketballAnimState(1.2, false, true);
  const shooting = basketballAnimState(1.3, true, true);
  assert.equal(idle.ballVisible, false);
  assert.equal(shooting.ballVisible, true);
  assert.ok(shooting.ballZ > 35);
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
