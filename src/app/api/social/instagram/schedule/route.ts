import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { resolvePublishMediaInputs } from "@/lib/social/publisher";

interface ScheduleBody {
  connectionId?: string;
  brandId?: string;
  postId?: string;
  mediaKind?: "image" | "reel" | "carousel";
  caption?: string;
  mediaAssetIds?: string[];
  mediaUrls?: string[];
  mediaKinds?: Array<"image" | "video">;
  scheduledFor?: string;
  idempotencyKey?: string;
}

export async function POST(request: Request) {
  const auth = await requireUserOrg();
  if (!auth.ok) return auth.response;

  if (auth.role === "reader") {
    return NextResponse.json(
      { error: "Tu rol es de solo lectura y no puede programar publicaciones." },
      { status: 403 },
    );
  }

  let body: ScheduleBody;
  try {
    body = (await request.json()) as ScheduleBody;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "JSON no válido" },
      { status: 400 },
    );
  }

  const brandId = body.brandId?.trim() ?? "";
  const mediaKind = body.mediaKind ?? "image";
  const caption = (body.caption ?? "").trim();
  const scheduledRaw = body.scheduledFor?.trim() ?? "";
  const idempotencyKey = body.idempotencyKey?.trim() || randomUUID();

  if (!brandId) {
    return NextResponse.json({ error: "Falta brandId" }, { status: 400 });
  }

  const scheduledDate = new Date(scheduledRaw);
  if (!scheduledRaw || Number.isNaN(scheduledDate.getTime())) {
    return NextResponse.json({ error: "Fecha y hora programada no válida." }, { status: 400 });
  }

  let connQuery = auth.supabase
    .from("social_connections")
    .select("id, account_username")
    .eq("organization_id", auth.organizationId)
    .eq("brand_id", brandId)
    .eq("provider", "instagram")
    .eq("status", "active");

  if (body.connectionId) {
    connQuery = connQuery.eq("id", body.connectionId);
  }

  const { data: connection, error: connError } = await connQuery.limit(1).maybeSingle();
  if (connError || !connection) {
    return NextResponse.json(
      { error: "Conecta primero una cuenta profesional de Instagram para esta marca." },
      { status: 400 },
    );
  }

  try {
    await resolvePublishMediaInputs({
      supabase: auth.supabase,
      organizationId: auth.organizationId,
      mediaKind,
      mediaAssetIds: body.mediaAssetIds,
      mediaUrls: body.mediaUrls,
      mediaKinds: body.mediaKinds,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Faltan archivos multimedia válidos" },
      { status: 400 },
    );
  }

  const { data: jobRow, error: upsertError } = await auth.supabase
    .from("publish_jobs")
    .upsert(
      {
        organization_id: auth.organizationId,
        connection_id: connection.id,
        brand_id: brandId,
        post_id: body.postId ?? null,
        provider: "instagram",
        media_kind: mediaKind,
        idempotency_key: idempotencyKey,
        payload: {
          caption,
          mediaAssetIds: body.mediaAssetIds ?? [],
          mediaUrls: body.mediaUrls ?? [],
          mediaKinds: body.mediaKinds ?? [],
        },
        status: "scheduled",
        scheduled_for: scheduledDate.toISOString(),
        created_by: auth.user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "idempotency_key" },
    )
    .select("id, status, scheduled_for")
    .single();

  if (upsertError || !jobRow) {
    return NextResponse.json(
      { error: upsertError?.message || "No se pudo programar la publicación." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    jobId: jobRow.id,
    status: jobRow.status,
    scheduledFor: jobRow.scheduled_for,
    username: connection.account_username,
  });
}

export async function DELETE(request: Request) {
  const auth = await requireUserOrg();
  if (!auth.ok) return auth.response;

  if (auth.role === "reader") {
    return NextResponse.json(
      { error: "Tu rol es de solo lectura y no puede cancelar trabajos." },
      { status: 403 },
    );
  }

  const jobId = new URL(request.url).searchParams.get("jobId")?.trim() ?? "";
  if (!jobId) {
    return NextResponse.json({ error: "Falta jobId" }, { status: 400 });
  }

  const { error } = await auth.supabase
    .from("publish_jobs")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", jobId)
    .eq("organization_id", auth.organizationId)
    .eq("status", "scheduled");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
