import { NextResponse, type NextRequest } from "next/server";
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
    return NextResponse.json({ error: "PDF no encontrado." }, { status: 404 });
  }

  const { data, error } = await ctx.supabase
    .from("pdf_documents")
    .select(
      "id, title, filename, size_bytes, page_count, favorite, object_key, annotations, created_at, updated_at",
    )
    .eq("organization_id", ctx.organizationId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Error al leer PDF:", error.message);
    return NextResponse.json(
      { error: "No se pudo leer el PDF." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ error: "PDF no encontrado." }, { status: 404 });
  }

  const { data: signed, error: signError } = await ctx.supabase.storage
    .from("media")
    .createSignedUrl(data.object_key, 300);

  if (signError) {
    console.error("Error al firmar URL del PDF:", signError.message);
  }

  return NextResponse.json({
    meta: {
      id: data.id,
      title: data.title,
      filename: data.filename,
      size: Number(data.size_bytes),
      pageCount: data.page_count,
      favorite: Boolean(data.favorite),
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    },
    annotations: data.annotations ?? {},
    signedUrl: signed?.signedUrl ?? null,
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
    return NextResponse.json({ error: "PDF no encontrado." }, { status: 404 });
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
    const trimmed = body.title.trim();
    if (!trimmed) {
      return NextResponse.json(
        { error: "El título no puede estar vacío." },
        { status: 400 },
      );
    }
    patch.title = trimmed.slice(0, 300);
  }
  if (typeof body.favorite === "boolean") {
    patch.favorite = body.favorite;
  }
  if (body.annotations !== undefined && typeof body.annotations === "object") {
    patch.annotations = body.annotations;
  }

  const { data, error } = await ctx.supabase
    .from("pdf_documents")
    .update(patch)
    .eq("organization_id", ctx.organizationId)
    .eq("id", id)
    .select("id, updated_at")
    .maybeSingle();

  if (error) {
    console.error("Error al actualizar PDF:", error.message);
    return NextResponse.json(
      { error: "No se pudo actualizar el PDF." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ error: "PDF no encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, updatedAt: data.updated_at });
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

  const { data: existing } = await ctx.supabase
    .from("pdf_documents")
    .select("object_key")
    .eq("organization_id", ctx.organizationId)
    .eq("id", id)
    .maybeSingle();

  if (existing?.object_key) {
    const { error: removeError } = await ctx.supabase.storage
      .from("media")
      .remove([existing.object_key]);
    if (removeError) {
      console.warn("No se pudo borrar el objeto PDF:", removeError.message);
    }
  }

  const { error } = await ctx.supabase
    .from("pdf_documents")
    .delete()
    .eq("organization_id", ctx.organizationId)
    .eq("id", id);

  if (error) {
    console.error("Error al eliminar PDF:", error.message);
    return NextResponse.json(
      { error: "No se pudo eliminar el PDF." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
