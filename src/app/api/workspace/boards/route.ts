import { NextResponse, type NextRequest } from "next/server";
import { parseBoardScene } from "@/lib/boards/store";
import { requireUserOrg } from "@/lib/supabase/org";

const VALID_BOARD_ID = /^[a-zA-Z0-9_-]{1,200}$/;

export async function GET() {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  const { data, error } = await ctx.supabase
    .from("workspace_boards")
    .select("id, title, updated_at")
    .eq("organization_id", ctx.organizationId)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Error al listar pizarras:", error.message);
    return NextResponse.json(
      { error: "No se pudieron cargar las pizarras." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    boards: (data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      updatedAt: row.updated_at,
    })),
  });
}

export async function POST(request: NextRequest) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") {
      return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const id =
    typeof body.id === "string" && VALID_BOARD_ID.test(body.id)
      ? body.id
      : crypto.randomUUID();
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 1000)
      : "Pizarra sin título";

  let scene;
  try {
    scene = parseBoardScene(
      body.scene ?? { elements: [], appState: {}, files: {} },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Escena inválida." },
      { status: 400 },
    );
  }

  const { data: existing } = await ctx.supabase
    .from("workspace_boards")
    .select("id, title, updated_at")
    .eq("organization_id", ctx.organizationId)
    .eq("id", id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({
      board: {
        id: existing.id,
        title: existing.title,
        updatedAt: existing.updated_at,
      },
    });
  }

  const now = new Date().toISOString();
  const { data, error } = await ctx.supabase
    .from("workspace_boards")
    .insert({
      organization_id: ctx.organizationId,
      id,
      title,
      scene,
      updated_by: ctx.user.id,
      created_at: now,
      updated_at: now,
    })
    .select("id, title, updated_at")
    .single();

  if (error || !data) {
    console.error("Error al crear pizarra:", error?.message);
    return NextResponse.json(
      { error: "No se pudo crear la pizarra." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      board: {
        id: data.id,
        title: data.title,
        updatedAt: data.updated_at,
      },
    },
    { status: 201 },
  );
}
