import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { runInstagramPublishJob, type ConnectionRow } from "@/lib/social/publisher";

interface PublishBody {
  connectionId?: string;
  brandId?: string;
  postId?: string;
  mediaKind?: "image" | "reel" | "carousel";
  caption?: string;
  mediaAssetIds?: string[];
  mediaUrls?: string[];
  mediaKinds?: Array<"image" | "video">;
  idempotencyKey?: string;
}

export async function POST(request: Request) {
  const auth = await requireUserOrg();
  if (!auth.ok) return auth.response;

  if (auth.role === "reader") {
    return NextResponse.json(
      { error: "Tu rol es de solo lectura y no puede publicar contenido." },
      { status: 403 },
    );
  }

  let body: PublishBody;
  try {
    body = (await request.json()) as PublishBody;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "JSON no válido" },
      { status: 400 },
    );
  }

  const brandId = body.brandId?.trim() ?? "";
  const mediaKind = body.mediaKind ?? "image";
  const caption = (body.caption ?? "").trim();
  const idempotencyKey = body.idempotencyKey?.trim() || randomUUID();

  if (!brandId) {
    return NextResponse.json({ error: "Falta brandId" }, { status: 400 });
  }

  const { data: existingJob } = await auth.supabase
    .from("publish_jobs")
    .select("id, status, remote_media_id, remote_permalink")
    .eq("idempotency_key", idempotencyKey)
    .eq("organization_id", auth.organizationId)
    .maybeSingle();

  if (existingJob?.status === "published") {
    return NextResponse.json({
      ok: true,
      idempotent: true,
      jobId: existingJob.id,
      mediaId: existingJob.remote_media_id,
      permalink: existingJob.remote_permalink,
    });
  }

  let connQuery = auth.supabase
    .from("social_connections")
    .select("id, account_id, account_username, account_type, encrypted_access_token, status")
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
      { error: "No hay ninguna cuenta activa de Instagram conectada para esta marca." },
      { status: 400 },
    );
  }

  try {
    const published = await runInstagramPublishJob({
      supabase: auth.supabase,
      organizationId: auth.organizationId,
      userId: auth.user.id,
      connection: connection as ConnectionRow,
      brandId,
      postId: body.postId,
      mediaKind,
      caption,
      mediaAssetIds: body.mediaAssetIds,
      mediaUrls: body.mediaUrls,
      mediaKinds: body.mediaKinds,
      idempotencyKey,
    });

    return NextResponse.json({
      ok: true,
      ...published,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al publicar en Instagram";
    const jobId = (err as { jobId?: string }).jobId;
    return NextResponse.json({ error: message, jobId }, { status: 502 });
  }
}
