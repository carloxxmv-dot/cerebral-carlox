import { NextResponse, type NextRequest } from "next/server";
import { decodeVideos, type SavedVideo } from "@/lib/videos/local";
import { requireUserOrg } from "@/lib/supabase/org";

function rowToVideo(row: {
  video_id: string;
  url: string;
  title: string | null;
  tags: string[] | null;
  notes: string | null;
  notes_doc: unknown;
  favorite: boolean | null;
  last_position_seconds: number | null;
  duration_seconds: number | null;
  board_id: string | null;
  notes_mode: string | null;
  created_at: string;
}): SavedVideo {
  return {
    id: row.video_id,
    title: row.title || row.video_id,
    url: row.url,
    tags: Array.isArray(row.tags) ? row.tags : [],
    notes: row.notes ?? "",
    favorite: Boolean(row.favorite),
    createdAt: row.created_at,
    ...(row.notes_doc ? { notesDoc: row.notes_doc as SavedVideo["notesDoc"] } : {}),
    ...(typeof row.last_position_seconds === "number"
      ? { positionSeconds: row.last_position_seconds }
      : {}),
    ...(typeof row.duration_seconds === "number"
      ? { durationSeconds: row.duration_seconds }
      : {}),
    ...(row.board_id ? { boardId: row.board_id } : {}),
    ...(row.notes_mode === "notes" || row.notes_mode === "board"
      ? { notesMode: row.notes_mode }
      : {}),
  };
}

export async function GET() {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  const { data, error } = await ctx.supabase
    .from("youtube_links")
    .select(
      "video_id, url, title, tags, notes, notes_doc, favorite, last_position_seconds, duration_seconds, board_id, notes_mode, created_at",
    )
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error al listar vídeos:", error.message);
    return NextResponse.json(
      { error: "No se pudieron cargar los vídeos." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    videos: (data ?? []).map(rowToVideo),
  });
}

export async function PUT(request: NextRequest) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  let videos: SavedVideo[];
  try {
    const body = (await request.json()) as { videos?: unknown };
    videos = decodeVideos(JSON.stringify(body?.videos ?? []));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lista de vídeos inválida." },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const desiredIds = new Set(videos.map((v) => v.id));

  const { data: existingRows, error: listError } = await ctx.supabase
    .from("youtube_links")
    .select("video_id")
    .eq("organization_id", ctx.organizationId);

  if (listError) {
    console.error("Error al consultar vídeos previos:", listError.message);
    return NextResponse.json(
      { error: "No se pudo sincronizar la biblioteca de vídeos." },
      { status: 500 },
    );
  }

  const toDelete = (existingRows ?? [])
    .map((r) => r.video_id as string)
    .filter((id) => !desiredIds.has(id));

  if (toDelete.length > 0) {
    const { error: delError } = await ctx.supabase
      .from("youtube_links")
      .delete()
      .eq("organization_id", ctx.organizationId)
      .in("video_id", toDelete);

    if (delError) {
      console.error("Error al eliminar vídeos:", delError.message);
      return NextResponse.json(
        { error: "No se pudieron actualizar los vídeos eliminados." },
        { status: 500 },
      );
    }
  }

  if (videos.length > 0) {
    const rows = videos.map((v) => ({
      organization_id: ctx.organizationId,
      video_id: v.id,
      url: v.url,
      title: v.title,
      tags: v.tags,
      notes: v.notes,
      notes_doc: v.notesDoc ?? null,
      favorite: v.favorite,
      last_position_seconds: Math.max(0, Math.floor(v.positionSeconds ?? 0)),
      duration_seconds:
        typeof v.durationSeconds === "number"
          ? Math.max(0, Math.floor(v.durationSeconds))
          : null,
      board_id: v.boardId ?? null,
      notes_mode: v.notesMode ?? "notes",
      created_by: ctx.user.id,
      created_at: v.createdAt,
      updated_at: now,
    }));

    const { error: upsertError } = await ctx.supabase
      .from("youtube_links")
      .upsert(rows, { onConflict: "organization_id,video_id" });

    if (upsertError) {
      console.error("Error al guardar vídeos:", upsertError.message);
      return NextResponse.json(
        { error: "No se pudieron guardar los vídeos en Supabase." },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ ok: true, count: videos.length });
}
