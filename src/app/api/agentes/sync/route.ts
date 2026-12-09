import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { parseSyncPayload } from "@/lib/agentes/presence";
import { getSupabaseConfig } from "@/lib/supabase/config";

function verifySecret(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const syncSecret = process.env.AGENT_SYNC_SECRET?.trim() ?? "";
  if (!syncSecret) {
    return NextResponse.json(
      { error: "AGENT_SYNC_SECRET no está configurado." },
      { status: 503 },
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const bearer = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const altSecret = request.headers.get("x-agent-sync-secret")?.trim() ?? "";
  const provided = bearer || altSecret;

  if (!provided || !verifySecret(syncSecret, provided)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const supabaseUrl = getSupabaseConfig()?.url ?? "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON no válido." }, { status: 400 });
  }

  let payload;
  try {
    payload = parseSyncPayload(body);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Datos de agentes inválidos." },
      { status: 400 },
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let organizationId =
    payload.organizationId || process.env.AGENT_SYNC_ORG_ID?.trim() || "";

  if (!organizationId) {
    const { data: org, error: orgError } = await admin
      .from("organizations")
      .select("id")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (orgError || !org?.id) {
      return NextResponse.json(
        { error: "No se encontró ninguna organización destino." },
        { status: 404 },
      );
    }
    organizationId = org.id;
  }

  const { data: existingRows, error: readError } = await admin
    .from("agent_presence")
    .select("external_agent_id, avatar, visible_in_room")
    .eq("organization_id", organizationId);

  if (readError) {
    console.error("Error consultando agent_presence en sync:", readError.message);
    return NextResponse.json(
      { error: "No se pudo consultar la tabla agent_presence." },
      { status: 500 },
    );
  }

  const existingMap = new Map<
    string,
    { avatar: string; visible_in_room: boolean }
  >();
  for (const row of existingRows ?? []) {
    existingMap.set(row.external_agent_id, {
      avatar: row.avatar,
      visible_in_room: row.visible_in_room,
    });
  }

  const nowIso = new Date().toISOString();
  if (payload.agents.length > 0) {
    const rowsToUpsert = payload.agents.map((agent) => {
      const prev = existingMap.get(agent.externalAgentId);
      return {
        organization_id: organizationId,
        external_agent_id: agent.externalAgentId,
        name: agent.name,
        role: agent.role,
        summary: agent.summary,
        skills: agent.skills,
        avatar: prev?.avatar ?? "auto",
        visible_in_room: prev?.visible_in_room ?? true,
        status: agent.status,
        activity_label: agent.activityLabel,
        last_heartbeat_at: nowIso,
        updated_at: nowIso,
      };
    });

    let { error: upsertError } = await admin
      .from("agent_presence")
      .upsert(rowsToUpsert, {
        onConflict: "organization_id,external_agent_id",
      });

    if (
      upsertError &&
      (upsertError.code === "42703" || upsertError.code === "PGRST204")
    ) {
      const legacyRows = rowsToUpsert.map(
        ({ summary: _s, skills: _k, ...rest }) => rest,
      );
      ({ error: upsertError } = await admin
        .from("agent_presence")
        .upsert(legacyRows, {
          onConflict: "organization_id,external_agent_id",
        }));
    }

    if (upsertError) {
      console.error("Error guardando agent_presence en sync:", upsertError.message);
      return NextResponse.json(
        { error: "No se pudo guardar el estado de los agentes." },
        { status: 500 },
      );
    }
  }

  const incomingIds = new Set(payload.agents.map((a) => a.externalAgentId));
  const missingIds = Array.from(existingMap.keys()).filter(
    (id) => !incomingIds.has(id),
  );
  if (missingIds.length > 0) {
    await admin
      .from("agent_presence")
      .update({
        status: "sin_senal",
        activity_label: "Sin señal",
        updated_at: nowIso,
      })
      .eq("organization_id", organizationId)
      .in("external_agent_id", missingIds);
  }

  return NextResponse.json({
    ok: true,
    organizationId,
    synced: payload.agents.length,
    updatedAt: nowIso,
  });
}
