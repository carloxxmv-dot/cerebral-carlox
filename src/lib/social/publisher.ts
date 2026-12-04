import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptSecret } from "@/lib/supabase/crypto";
import { publishInstagramMedia } from "@/lib/social/instagram";
import { isSafeHttpsUrl } from "@/lib/social/schedule";

export interface PublishJobPayload {
  caption?: string;
  mediaAssetIds?: string[];
  mediaUrls?: string[];
  mediaKinds?: Array<"image" | "video">;
}

export interface ConnectionRow {
  id: string;
  account_id: string;
  account_username: string;
  account_type: string;
  encrypted_access_token: string;
  status: string;
}

export async function resolvePublishMediaInputs(params: {
  supabase: SupabaseClient;
  organizationId: string;
  mediaKind: "image" | "reel" | "carousel";
  mediaAssetIds?: string[];
  mediaUrls?: string[];
  mediaKinds?: Array<"image" | "video">;
}): Promise<{ resolvedUrls: string[]; resolvedKinds: Array<"image" | "video"> }> {
  const { supabase, organizationId, mediaKind, mediaAssetIds, mediaUrls, mediaKinds } = params;
  const resolvedUrls: string[] = [];
  const resolvedKinds: Array<"image" | "video"> = [];

  if (Array.isArray(mediaAssetIds) && mediaAssetIds.length > 0) {
    const { data: assets, error: assetsError } = await supabase
      .from("media_assets")
      .select("id, object_key, mime_type")
      .eq("organization_id", organizationId)
      .in("id", mediaAssetIds);

    if (assetsError || !assets || assets.length === 0) {
      throw new Error("No se pudieron localizar los archivos multimedia seleccionados.");
    }

    const byId = new Map(assets.map((a) => [a.id, a]));
    for (const assetId of mediaAssetIds) {
      const asset = byId.get(assetId);
      if (!asset) continue;
      const { data: signed, error: signError } = await supabase.storage
        .from("media")
        .createSignedUrl(asset.object_key, 900);
      if (signError || !signed?.signedUrl) {
        throw new Error("No se pudo firmar la URL temporal para publicar en Instagram.");
      }
      resolvedUrls.push(signed.signedUrl);
      resolvedKinds.push(asset.mime_type.startsWith("video/") ? "video" : "image");
    }
  }

  if (Array.isArray(mediaUrls)) {
    mediaUrls.forEach((url, index) => {
      if (typeof url === "string" && isSafeHttpsUrl(url.trim())) {
        resolvedUrls.push(url.trim());
        resolvedKinds.push(mediaKinds?.[index] ?? (mediaKind === "reel" ? "video" : "image"));
      }
    });
  }

  if (resolvedUrls.length === 0) {
    throw new Error(
      "Necesitas adjuntar una imagen o vídeo en el espacio sincronizado o una URL HTTPS válida para publicar en Instagram.",
    );
  }

  return { resolvedUrls, resolvedKinds };
}

export async function runInstagramPublishJob(params: {
  supabase: SupabaseClient;
  organizationId: string;
  userId?: string | null;
  connection: ConnectionRow;
  brandId: string;
  postId?: string | null;
  mediaKind: "image" | "reel" | "carousel";
  caption: string;
  mediaAssetIds?: string[];
  mediaUrls?: string[];
  mediaKinds?: Array<"image" | "video">;
  existingJobId?: string;
  idempotencyKey?: string;
}): Promise<{
  jobId: string;
  mediaId: string;
  permalink: string | null;
  username: string;
}> {
  const {
    supabase,
    organizationId,
    userId,
    connection,
    brandId,
    postId,
    mediaKind,
    caption,
    mediaAssetIds,
    mediaUrls,
    mediaKinds,
    existingJobId,
  } = params;

  const idempotencyKey = params.idempotencyKey?.trim() || randomUUID();

  let jobId: string = existingJobId ?? "";
  if (!jobId) {
    const { data: jobRow, error: jobInsertError } = await supabase
      .from("publish_jobs")
      .upsert(
        {
          organization_id: organizationId,
          connection_id: connection.id,
          brand_id: brandId,
          post_id: postId ?? null,
          provider: "instagram",
          media_kind: mediaKind,
          idempotency_key: idempotencyKey,
          payload: {
            caption,
            mediaAssetIds: mediaAssetIds ?? [],
            mediaUrls: mediaUrls ?? [],
            mediaKinds: mediaKinds ?? [],
          },
          status: "processing",
          attempts: 1,
          created_by: userId ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "idempotency_key" },
      )
      .select("id")
      .single();

    if (jobInsertError || !jobRow) {
      throw new Error(jobInsertError?.message || "No se pudo registrar el trabajo de publicación.");
    }
    jobId = jobRow.id;
  }

  try {
    const { resolvedUrls, resolvedKinds } = await resolvePublishMediaInputs({
      supabase,
      organizationId,
      mediaKind,
      mediaAssetIds,
      mediaUrls,
      mediaKinds,
    });

    const accessToken = decryptSecret(connection.encrypted_access_token);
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

    await supabase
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
      .eq("id", jobId);

    return {
      jobId,
      mediaId: published.mediaId,
      permalink: published.permalink,
      username: connection.account_username,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al publicar en Instagram";
    await supabase
      .from("publish_jobs")
      .update({
        status: "failed",
        last_error: message,
        updated_at: new Date().toISOString(),
      })
      .eq("id", jobId);

    const wrapped = new Error(message) as Error & { jobId?: string };
    wrapped.jobId = jobId;
    throw wrapped;
  }
}

export async function processDuePublishJobs(
  supabase: SupabaseClient,
  organizationId?: string,
): Promise<{
  processed: number;
  published: number;
  failed: number;
  results: Array<{
    jobId: string;
    postId: string | null;
    status: "published" | "failed";
    permalink?: string | null;
    error?: string;
  }>;
}> {
  let query = supabase
    .from("publish_jobs")
    .select(
      "id, organization_id, connection_id, brand_id, post_id, media_kind, payload, attempts, idempotency_key",
    )
    .eq("provider", "instagram")
    .eq("status", "scheduled")
    .lte("scheduled_for", new Date().toISOString())
    .order("scheduled_for", { ascending: true })
    .limit(10);

  if (organizationId) {
    query = query.eq("organization_id", organizationId);
  }

  const { data: dueJobs, error: fetchError } = await query;
  if (fetchError) {
    throw new Error(fetchError.message);
  }

  const results: Array<{
    jobId: string;
    postId: string | null;
    status: "published" | "failed";
    permalink?: string | null;
    error?: string;
  }> = [];

  for (const job of dueJobs ?? []) {
    const { data: locked } = await supabase
      .from("publish_jobs")
      .update({
        status: "processing",
        attempts: (job.attempts ?? 0) + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id)
      .eq("status", "scheduled")
      .select("id")
      .maybeSingle();

    if (!locked) continue;

    let connQuery = supabase
      .from("social_connections")
      .select("id, account_id, account_username, account_type, encrypted_access_token, status")
      .eq("organization_id", job.organization_id)
      .eq("brand_id", job.brand_id)
      .eq("provider", "instagram")
      .eq("status", "active");

    if (job.connection_id) {
      connQuery = connQuery.eq("id", job.connection_id);
    }

    const { data: connection } = await connQuery.limit(1).maybeSingle();
    if (!connection) {
      const msg = "No hay ninguna cuenta activa de Instagram para publicar este trabajo.";
      await supabase
        .from("publish_jobs")
        .update({
          status: "failed",
          last_error: msg,
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      results.push({ jobId: job.id, postId: job.post_id, status: "failed", error: msg });
      continue;
    }

    const payload = (job.payload ?? {}) as PublishJobPayload;
    const mediaKind =
      job.media_kind === "reel" || job.media_kind === "carousel" ? job.media_kind : "image";

    try {
      const out = await runInstagramPublishJob({
        supabase,
        organizationId: job.organization_id,
        connection: connection as ConnectionRow,
        brandId: job.brand_id,
        postId: job.post_id,
        mediaKind,
        caption: typeof payload.caption === "string" ? payload.caption : "",
        mediaAssetIds: Array.isArray(payload.mediaAssetIds) ? payload.mediaAssetIds : [],
        mediaUrls: Array.isArray(payload.mediaUrls) ? payload.mediaUrls : [],
        mediaKinds: Array.isArray(payload.mediaKinds) ? payload.mediaKinds : [],
        existingJobId: job.id,
        idempotencyKey: job.idempotency_key,
      });
      results.push({
        jobId: out.jobId,
        postId: job.post_id,
        status: "published",
        permalink: out.permalink,
      });
    } catch (err) {
      results.push({
        jobId: job.id,
        postId: job.post_id,
        status: "failed",
        error: err instanceof Error ? err.message : "Error desconocido al publicar",
      });
    }
  }

  return {
    processed: results.length,
    published: results.filter((r) => r.status === "published").length,
    failed: results.filter((r) => r.status === "failed").length,
    results,
  };
}
