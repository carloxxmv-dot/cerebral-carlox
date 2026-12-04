import { NextResponse, type NextRequest } from "next/server";
import { parseBoardScene } from "@/lib/boards/store";
import { requireUserOrg } from "@/lib/supabase/org";

const VALID_BOARD_ID = /^[a-zA-Z0-9_-]{1,200}$/;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  const { id } = await context.params;

  if (!VALID_BOARD_ID.test(id)) {
    return NextResponse.json({ error: "Pizarra no encontrada." }, { status: 404 });
  }

  const { data, error } = await ctx.supabase
    .from("workspace_boards")
    .select("id, title, scene, updated_at")
    .eq("organization_id", ctx.organizationId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Error al leer pizarra:", error.message);
    return NextResponse.json(
      { error: "No se pudo leer la pizarra." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Pizarra no encontrada." }, { status: 404 });
  }

  return NextResponse.json({
    id: data.id,
    title: data.title,
    scene: data.scene,
    updatedAt: data.updated_at,
  });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  const { id } = await context.params;

  if (!VALID_BOARD_ID.test(id)) {
    return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
  }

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

  const updateData: Record<string, unknown> = {
    updated_by: ctx.user.id,
    updated_at: new Date().toISOString(),
  };

  if (typeof body.title === "string") {
    updateData.title = body.title.trim().slice(0, 1000) || "Pizarra sin título";
  }

  if (body.scene !== undefined) {
    try {
      updateData.scene = parseBoardScene(body.scene);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Escena inválida." },
        { status: 400 },
      );
    }
  }

  const { data, error } = await ctx.supabase
    .from("workspace_boards")
    .update(updateData)
    .eq("organization_id", ctx.organizationId)
    .eq("id", id)
    .select("id, title, updated_at")
    .maybeSingle();

  if (error) {
    console.error("Error al guardar pizarra:", error.message);
    return NextResponse.json(
      { error: "No se pudo guardar la pizarra." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Pizarra no encontrada." }, { status: 404 });
  }

  return NextResponse.json({
    board: {
      id: data.id,
      title: data.title,
      updatedAt: data.updated_at,
    },
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  const { id } = await context.params;

  if (!VALID_BOARD_ID.test(id)) {
    return NextResponse.json({ ok: true });
  }

  const { error } = await ctx.supabase
    .from("workspace_boards")
    .delete()
    .eq("organization_id", ctx.organizationId)
    .eq("id", id);

  if (error) {
    console.error("Error al eliminar pizarra:", error.message);
    return NextResponse.json(
      { error: "No se pudo eliminar la pizarra." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
