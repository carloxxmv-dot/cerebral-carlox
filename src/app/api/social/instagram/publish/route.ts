import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { decryptSecret } from "@/lib/supabase/crypto";
import { publishInstagramMedia } from "@/lib/social/instagram";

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

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:";
  } catch (err) {
    void err;
    return false;
  }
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
    .select("id, status, remote_media_id, remote_permalink, last_error")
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
    .select("id, account_id, account_username, account_type, encrypted_access_token, status, token_expires_at")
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

  const resolvedUrls: string[] = [];
  const resolvedKinds: Array<"image" | "video"> = [];

  if (Array.isArray(body.mediaAssetIds) && body.mediaAssetIds.length > 0) {
    const { data: assets, error: assetsError } = await auth.supabase
      .from("media_assets")
      .select("id, object_key, mime_type")
      .eq("organization_id", auth.organizationId)
      .in("id", body.mediaAssetIds);

    if (assetsError || !assets || assets.length === 0) {
      return NextResponse.json(
        { error: "No se pudieron localizar los archivos multimedia seleccionados." },
        { status: 400 },
      );
    }

    const byId = new Map(assets.map((a) => [a.id, a]));
    for (const assetId of body.mediaAssetIds) {
      const asset = byId.get(assetId);
      if (!asset) continue;
      const { data: signed, error: signError } = await auth.supabase.storage
        .from("media")
        .createSignedUrl(asset.object_key, 900);
      if (signError || !signed?.signedUrl) {
        return NextResponse.json(
          { error: "No se pudo firmar la URL temporal para publicar en Instagram." },
          { status: 500 },
        );
      }
      resolvedUrls.push(signed.signedUrl);
      resolvedKinds.push(asset.mime_type.startsWith("video/") ? "video" : "image");
    }
  }

  if (Array.isArray(body.mediaUrls)) {
    body.mediaUrls.forEach((url, index) => {
      if (typeof url === "string" && isSafeHttpsUrl(url.trim())) {
        resolvedUrls.push(url.trim());
        resolvedKinds.push(body.mediaKinds?.[index] ?? (mediaKind === "reel" ? "video" : "image"));
      }
    });
  }

  if (resolvedUrls.length === 0) {
    return NextResponse.json(
      { error: "Necesitas adjuntar una imagen o vídeo con URL HTTPS válida para publicar en Instagram." },
      { status: 400 },
    );
  }

  let accessToken: string;
  try {
    accessToken = decryptSecret(connection.encrypted_access_token);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "No se pudo descifrar el token de acceso." },
      { status: 500 },
    );
  }

  const { data: jobRow, error: jobInsertError } = await auth.supabase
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
          mediaCount: resolvedUrls.length,
        },
        status: "processing",
        attempts: (existingJob ? 1 : 0) + 1,
        created_by: auth.user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "idempotency_key" },
    )
    .select("id")
    .single();

  if (jobInsertError || !jobRow) {
    return NextResponse.json(
      { error: jobInsertError?.message || "No se pudo registrar el trabajo de publicación." },
      { status: 500 },
    );
  }

  try {
    const apiMode =
      connection.account_type === "BUSINESS_UNIFIED" || process.env.INSTAGRAM_LOGIN_CONFIG_ID
        ? "unified"
        : "instagram";
    const published = await publishInstagramMedia({
      accountId: connection.account_id,
      accessToken,
      apiMode,
      mediaKind,
      caption,
      mediaUrls: resolvedUrls,
      mediaKinds: resolvedKinds,
    });

    await auth.supabase
      .from("publish_jobs")
      .update({
        status: "published",
        remote_container_id: published.creationId,
        remote_media_id: published.mediaId,
        remote_permalink: published.permalink,
        last_error: null,
        published_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", jobRow.id);

    return NextResponse.json({
      ok: true,
      jobId: jobRow.id,
      mediaId: published.mediaId,
      permalink: published.permalink,
      username: connection.account_username,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al publicar en Instagram";
    await auth.supabase
      .from("publish_jobs")
      .update({
        status: "failed",
        last_error: message,
        updated_at: new Date().toISOString(),
      })
      .eq("id", jobRow.id);

    return NextResponse.json({ error: message, jobId: jobRow.id }, { status: 502 });
  }
}
