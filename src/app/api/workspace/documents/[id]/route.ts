import { NextResponse, type NextRequest } from "next/server";
import { validateDocContent } from "@/components/docs/content";
import { sanitizeHtml } from "@/components/docs/html";
import { requireUserOrg } from "@/lib/supabase/org";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  const { id } = await context.params;

  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
  }

  const { data, error } = await ctx.supabase
    .from("documents")
    .select("id, title, content, html, word_count, favorite, created_at, updated_at")
    .eq("organization_id", ctx.organizationId)
    .eq("id", id)
    .is("archived_at", null)
    .maybeSingle();

  if (error) {
    console.error("Error al cargar documento:", error.message);
    return NextResponse.json(
      { error: "No se pudo cargar el documento." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
  }

  return NextResponse.json({
    doc: {
      id: data.id,
      title: data.title,
      content: validateDocContent(data.content),
      html: data.html ?? "",
      wordCount: data.word_count ?? 0,
      favorite: Boolean(data.favorite),
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    },
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  const { id } = await context.params;

  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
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

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.title === "string") {
    patch.title = body.title.trim().slice(0, 300) || "Documento sin título";
  }
  if (body.content !== undefined) {
    try {
      patch.content = validateDocContent(body.content);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Contenido inválido." },
        { status: 400 },
      );
    }
  }
  if (typeof body.html === "string") {
    patch.html = sanitizeHtml(body.html);
  }
  if (typeof body.wordCount === "number" && Number.isFinite(body.wordCount)) {
    patch.word_count = Math.max(0, Math.floor(body.wordCount));
  }
  if (typeof body.favorite === "boolean") {
    patch.favorite = body.favorite;
  }

  const { data, error } = await ctx.supabase
    .from("documents")
    .update(patch)
    .eq("organization_id", ctx.organizationId)
    .eq("id", id)
    .select("updated_at")
    .maybeSingle();

  if (error) {
    console.error("Error al guardar documento:", error.message);
    return NextResponse.json(
      { error: "No se pudo guardar el documento." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
  }

  return NextResponse.json({ updatedAt: data.updated_at });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  const { id } = await context.params;

  if (!UUID_RE.test(id)) {
    return NextResponse.json({ ok: true });
  }

  const { error } = await ctx.supabase
    .from("documents")
    .delete()
    .eq("organization_id", ctx.organizationId)
    .eq("id", id);

  if (error) {
    console.error("Error al eliminar documento:", error.message);
    return NextResponse.json(
      { error: "No se pudo eliminar el documento." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
