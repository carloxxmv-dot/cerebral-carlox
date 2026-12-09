import { NextResponse, type NextRequest } from "next/server";
import {
  computeEffectiveStatus,
  isAvatarKind,
  isRoomState,
  parseSkillSummaries,
  resolveAvatar,
  type AgentAvatarKind,
  type AgentPresenceItem,
} from "@/lib/agentes/presence";
import { requireUserOrg } from "@/lib/supabase/org";

interface PresenceRow {
  external_agent_id: string;
  name: string;
  role: string;
  summary?: string | null;
  skills?: unknown;
  avatar: string;
  visible_in_room: boolean;
  status: string;
  activity_label: string;
  last_heartbeat_at: string;
  updated_at: string;
}

const FULL_SELECT =
  "external_agent_id, name, role, summary, skills, avatar, visible_in_room, status, activity_label, last_heartbeat_at, updated_at";
const BASE_SELECT =
  "external_agent_id, name, role, avatar, visible_in_room, status, activity_label, last_heartbeat_at, updated_at";

function mapPresenceRow(row: PresenceRow, nowMs: number): AgentPresenceItem {
  const avatar: AgentAvatarKind = isAvatarKind(row.avatar) ? row.avatar : "auto";
  const status = isRoomState(row.status) ? row.status : "sin_senal";
  return {
    externalAgentId: row.external_agent_id,
    name: row.name,
    role: row.role ?? "",
    summary: row.summary ?? "",
    skills: parseSkillSummaries(row.skills),
    avatar,
    resolvedAvatar: resolveAvatar(row.name, avatar),
    visibleInRoom: Boolean(row.visible_in_room),
    status,
    effectiveStatus: computeEffectiveStatus(status, row.last_heartbeat_at, nowMs),
    activityLabel: row.activity_label ?? "",
    lastHeartbeatAt: row.last_heartbeat_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(code?: string, message?: string): boolean {
  if (code === "42P01" || code === "PGRST205") return true;
  return Boolean(message && message.toLowerCase().includes("agent_presence") && message.toLowerCase().includes("not"));
}

function isMissingColumnError(code?: string): boolean {
  return code === "42703" || code === "PGRST204";
}

export async function GET() {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  const syncConfigured = Boolean(
    process.env.AGENT_SYNC_SECRET?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );

  const fullRes = await ctx.supabase
    .from("agent_presence")
    .select(FULL_SELECT)
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: true });

  let data: PresenceRow[] | null = fullRes.data as PresenceRow[] | null;
  let error = fullRes.error;

  if (error && isMissingColumnError(error.code)) {
    const baseRes = await ctx.supabase
      .from("agent_presence")
      .select(BASE_SELECT)
      .eq("organization_id", ctx.organizationId)
      .order("created_at", { ascending: true });
    data = baseRes.data as PresenceRow[] | null;
    error = baseRes.error;
  }

  if (error) {
    if (isMissingTableError(error.code, error.message)) {
      return NextResponse.json({
        agents: [],
        syncConfigured,
        migrationMissing: true,
        organizationId: ctx.organizationId,
      });
    }
    console.error("Error leyendo agent_presence:", error.message);
    return NextResponse.json(
      { error: "No se pudo leer el estado en vivo de los agentes." },
      { status: 500 },
    );
  }

  const nowMs = Date.now();
  const agents = ((data ?? []) as PresenceRow[]).map((row) =>
    mapPresenceRow(row, nowMs),
  );

  return NextResponse.json({
    agents,
    syncConfigured,
    migrationMissing: false,
    organizationId: ctx.organizationId,
  });
}

export async function PATCH(request: NextRequest) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  if (ctx.role === "reader") {
    return NextResponse.json(
      { error: "No tienes permisos para modificar el salón." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON no válido." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const externalAgentId =
    typeof input.externalAgentId === "string"
      ? input.externalAgentId.trim()
      : "";
  if (!externalAgentId) {
    return NextResponse.json(
      { error: "Falta el identificador del agente." },
      { status: 400 },
    );
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof input.visibleInRoom === "boolean") {
    updates.visible_in_room = input.visibleInRoom;
  }
  if (input.avatar !== undefined) {
    if (!isAvatarKind(input.avatar)) {
      return NextResponse.json(
        { error: "Avatar no reconocido." },
        { status: 400 },
      );
    }
    updates.avatar = input.avatar;
  }

  if (Object.keys(updates).length === 1) {
    return NextResponse.json(
      { error: "No hay cambios para aplicar." },
      { status: 400 },
    );
  }

  const fullUp = await ctx.supabase
    .from("agent_presence")
    .update(updates)
    .eq("organization_id", ctx.organizationId)
    .eq("external_agent_id", externalAgentId)
    .select(FULL_SELECT)
    .maybeSingle();

  let data: PresenceRow | null = fullUp.data as PresenceRow | null;
  let error = fullUp.error;

  if (error && isMissingColumnError(error.code)) {
    const baseUp = await ctx.supabase
      .from("agent_presence")
      .update(updates)
      .eq("organization_id", ctx.organizationId)
      .eq("external_agent_id", externalAgentId)
      .select(BASE_SELECT)
      .maybeSingle();
    data = baseUp.data as PresenceRow | null;
    error = baseUp.error;
  }

  if (error) {
    console.error("Error actualizando agent_presence:", error.message);
    return NextResponse.json(
      { error: "No se pudo actualizar la configuración del agente." },
      { status: 500 },
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: "Agente no encontrado en esta organización." },
      { status: 404 },
    );
  }

  return NextResponse.json({
    ok: true,
    agent: mapPresenceRow(data as PresenceRow, Date.now()),
  });
}
