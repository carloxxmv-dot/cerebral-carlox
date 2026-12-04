import { NextResponse, type NextRequest } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";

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

  const id = typeof body.id === "string" ? body.id : crypto.randomUUID();
  const objectKey =
    typeof body.objectKey === "string" &&
    body.objectKey.startsWith(`${ctx.organizationId}/`)
      ? body.objectKey
      : `${ctx.organizationId}/files/${id}`;
  const mimeType =
    typeof body.mimeType === "string" && body.mimeType
      ? body.mimeType
      : "application/octet-stream";
  const filename =
    typeof body.filename === "string" ? body.filename.slice(0, 300) : "archivo";
  const sizeBytes =
    typeof body.sizeBytes === "number" && Number.isFinite(body.sizeBytes)
      ? Math.max(0, Math.floor(body.sizeBytes))
      : 0;

  const { error } = await ctx.supabase.from("media_assets").upsert(
    {
      id,
      organization_id: ctx.organizationId,
      object_key: objectKey,
      mime_type: mimeType,
      size_bytes: sizeBytes,
      filename,
      created_by: ctx.user.id,
    },
    { onConflict: "object_key" },
  );

  if (error) {
    console.error("Error al registrar medio:", error.message);
    return NextResponse.json(
      { error: "No se pudo registrar el archivo multimedia." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, id, objectKey }, { status: 201 });
}
