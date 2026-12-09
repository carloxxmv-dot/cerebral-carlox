import type { RoomState } from "./types";

export const AVATAR_KINDS = [
  "auto",
  "messi",
  "apache",
  "carmelo",
  "virgil",
  "classic",
] as const;

export type AgentAvatarKind = (typeof AVATAR_KINDS)[number];
export type ResolvedAvatar = Exclude<AgentAvatarKind, "auto">;

export const ROOM_STATES: readonly RoomState[] = [
  "trabajando",
  "sin_encargo",
  "espera",
  "te_necesita",
  "fallo",
  "sin_senal",
] as const;

export const HEARTBEAT_TIMEOUT_MS = 90_000;

export interface AgentSkillSummary {
  name: string;
  summary: string;
}

export interface AgentPresenceItem {
  externalAgentId: string;
  name: string;
  role: string;
  summary: string;
  skills: AgentSkillSummary[];
  avatar: AgentAvatarKind;
  resolvedAvatar: ResolvedAvatar;
  visibleInRoom: boolean;
  status: RoomState;
  effectiveStatus: RoomState;
  activityLabel: string;
  lastHeartbeatAt: string;
  updatedAt: string;
}

export interface SyncAgentInput {
  externalAgentId: string;
  name: string;
  role: string;
  summary: string;
  skills: AgentSkillSummary[];
  status: RoomState;
  activityLabel: string;
}

export interface ParsedSyncPayload {
  organizationId?: string;
  agents: SyncAgentInput[];
}

export const AVATAR_LABELS: Record<AgentAvatarKind, string> = {
  auto: "Automático según nombre",
  messi: "Messi (Selección Española + Botas de oro)",
  apache: "Apache (Perro bodeguero)",
  carmelo: "Carmelo (Abuelo elegante con gafas y puro)",
  virgil: "Virgil (Urbano moderno con afro)",
  classic: "Clásico de oficina",
};

export const STATUS_LABELS: Record<RoomState, string> = {
  trabajando: "Trabajando",
  sin_encargo: "Libre",
  espera: "En espera",
  te_necesita: "Te necesita",
  fallo: "Error",
  sin_senal: "Sin señal",
};

export function isRoomState(value: unknown): value is RoomState {
  return typeof value === "string" && (ROOM_STATES as readonly string[]).includes(value);
}

export function isAvatarKind(value: unknown): value is AgentAvatarKind {
  return typeof value === "string" && (AVATAR_KINDS as readonly string[]).includes(value);
}

export function resolveAvatar(name: string, avatar: AgentAvatarKind): ResolvedAvatar {
  if (avatar !== "auto") return avatar;
  const lower = name.trim().toLowerCase();
  if (lower.includes("messi")) return "messi";
  if (lower.includes("apache")) return "apache";
  if (lower.includes("carmelo")) return "carmelo";
  if (lower.includes("virgil")) return "virgil";
  return "classic";
}

export function computeEffectiveStatus(
  status: RoomState,
  lastHeartbeatAt: string,
  nowMs = Date.now(),
): RoomState {
  const parsed = Date.parse(lastHeartbeatAt);
  if (!Number.isFinite(parsed) || nowMs - parsed > HEARTBEAT_TIMEOUT_MS) {
    return "sin_senal";
  }
  return status;
}

export function summarizeRoomPresence(agents: AgentPresenceItem[]): {
  visibleCount: number;
  workingCount: number;
  idleCount: number;
  offlineCount: number;
  badgeText: string;
} {
  const visible = agents.filter((a) => a.visibleInRoom);
  if (!visible.length) {
    return {
      visibleCount: 0,
      workingCount: 0,
      idleCount: 0,
      offlineCount: 0,
      badgeText: agents.length ? "Todos ocultos en el salón" : "Sin agentes conectados",
    };
  }

  let workingCount = 0;
  let idleCount = 0;
  let offlineCount = 0;
  for (const agent of visible) {
    if (agent.effectiveStatus === "trabajando") workingCount++;
    else if (agent.effectiveStatus === "sin_senal") offlineCount++;
    else idleCount++;
  }

  if (offlineCount === visible.length) {
    return {
      visibleCount: visible.length,
      workingCount,
      idleCount,
      offlineCount,
      badgeText: `${visible.length} en el salón · Mac sin señal`,
    };
  }

  const parts: string[] = [];
  if (workingCount > 0) parts.push(`${workingCount} trabajando`);
  if (idleCount > 0) parts.push(`${idleCount} libre${idleCount === 1 ? "" : "s"}`);
  if (offlineCount > 0) parts.push(`${offlineCount} sin señal`);
  return {
    visibleCount: visible.length,
    workingCount,
    idleCount,
    offlineCount,
    badgeText: parts.join(" · "),
  };
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

export function parseSkillSummaries(raw: unknown): AgentSkillSummary[] {
  if (!Array.isArray(raw)) return [];
  const out: AgentSkillSummary[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const name = cleanText(obj.name, 64);
    const summary = cleanText(obj.summary, 180);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, summary });
    if (out.length >= 16) break;
  }
  return out;
}

export function parseSyncPayload(body: unknown): ParsedSyncPayload {
  if (!body || typeof body !== "object") {
    throw new Error("Cuerpo JSON inválido.");
  }
  const obj = body as Record<string, unknown>;
  const organizationId =
    typeof obj.organizationId === "string" && obj.organizationId.trim()
      ? obj.organizationId.trim()
      : undefined;

  if (!Array.isArray(obj.agents) || obj.agents.length > 50) {
    throw new Error("El campo agents debe ser una lista de hasta 50 elementos.");
  }

  const agents: SyncAgentInput[] = [];
  const seen = new Set<string>();
  for (const raw of obj.agents) {
    if (!raw || typeof raw !== "object") {
      throw new Error("Elemento de agente inválido.");
    }
    const item = raw as Record<string, unknown>;
    const externalAgentId = cleanText(item.externalAgentId, 120);
    const name = cleanText(item.name, 80);
    if (!externalAgentId || !name) {
      throw new Error("Cada agente requiere externalAgentId y name.");
    }
    if (seen.has(externalAgentId)) continue;
    seen.add(externalAgentId);
    const status = isRoomState(item.status) ? item.status : "sin_senal";
    agents.push({
      externalAgentId,
      name,
      role: cleanText(item.role, 120),
      summary: cleanText(item.summary, 320),
      skills: parseSkillSummaries(item.skills),
      status,
      activityLabel: cleanText(item.activityLabel, 80),
    });
  }

  return { organizationId, agents };
}
