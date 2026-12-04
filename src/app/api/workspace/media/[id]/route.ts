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
    return NextResponse.json({ error: "Medio no encontrado." }, { status: 404 });
  }

  const { data, error } = await ctx.supabase
    .from("media_assets")
    .select("id, object_key, mime_type, filename, size_bytes, created_at")
    .eq("organization_id", ctx.organizationId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Error al leer medio:", error.message);
    return NextResponse.json(
      { error: "No se pudo leer el archivo multimedia." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Medio no encontrado." }, { status: 404 });
  }

  const { data: signed, error: signError } = await ctx.supabase.storage
    .from("media")
    .createSignedUrl(data.object_key, 300);

  if (signError || !signed?.signedUrl) {
    console.error("Error al firmar URL de medio:", signError?.message);
    return NextResponse.json(
      { error: "No se pudo generar acceso al archivo." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    id: data.id,
    name: data.filename || "archivo",
    type: data.mime_type,
    sizeBytes: Number(data.size_bytes),
    createdAt: data.created_at,
    signedUrl: signed.signedUrl,
  });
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
    .from("media_assets")
    .select("object_key")
    .eq("organization_id", ctx.organizationId)
    .eq("id", id)
    .maybeSingle();

  if (existing?.object_key) {
    const { error: removeError } = await ctx.supabase.storage
      .from("media")
      .remove([existing.object_key]);
    if (removeError) {
      console.warn("No se pudo borrar el objeto de Storage:", removeError.message);
    }
  }

  await ctx.supabase
    .from("media_assets")
    .delete()
    .eq("organization_id", ctx.organizationId)
    .eq("id", id);

  return NextResponse.json({ ok: true });
}
