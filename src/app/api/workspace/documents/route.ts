import { NextResponse, type NextRequest } from "next/server";
import { validateDocContent } from "@/components/docs/content";
import { buildExcerpt, buildPreview, sanitizeHtml } from "@/components/docs/html";
import { requireUserOrg } from "@/lib/supabase/org";

const DEFAULT_DOC_TITLE = "Documento sin título";
const EMPTY_CONTENT = { type: "doc", content: [{ type: "paragraph" }] };

function rowToMeta(row: {
  id: string;
  title: string;
  html: string;
  word_count: number;
  favorite: boolean;
  created_at: string;
  updated_at: string;
}) {
  const preview = buildPreview(row.html || "");
  return {
    id: row.id,
    title: row.title || DEFAULT_DOC_TITLE,
    updatedAt: row.updated_at,
    createdAt: row.created_at,
    wordCount: row.word_count ?? 0,
    favorite: Boolean(row.favorite),
    excerpt: buildExcerpt(preview),
    preview,
  };
}

export async function GET() {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  const { data, error } = await ctx.supabase
    .from("documents")
    .select("id, title, html, word_count, favorite, created_at, updated_at")
    .eq("organization_id", ctx.organizationId)
    .is("archived_at", null)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Error al listar documentos:", error.message);
    return NextResponse.json(
      { error: "No se pudieron cargar los documentos." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    mode: "remote",
    docs: (data ?? []).map(rowToMeta),
  });
}

export async function POST(request: NextRequest) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  let body: Record<string, unknown> = {};
  try {
    const parsed: unknown = await request.json();
    if (parsed && typeof parsed === "object") {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    body = {};
  }

  let content;
  try {
    content = validateDocContent(body.content ?? EMPTY_CONTENT);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Contenido inválido." },
      { status: 400 },
    );
  }

  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 300)
      : DEFAULT_DOC_TITLE;
  const html = typeof body.html === "string" ? sanitizeHtml(body.html) : "";
  const wordCount =
    typeof body.wordCount === "number" && Number.isFinite(body.wordCount)
      ? Math.max(0, Math.floor(body.wordCount))
      : 0;

  const { data, error } = await ctx.supabase
    .from("documents")
    .insert({
      organization_id: ctx.organizationId,
      title,
      content,
      html,
      word_count: wordCount,
      favorite: body.favorite === true,
      created_by: ctx.user.id,
    })
    .select("id, title, html, word_count, favorite, created_at, updated_at")
    .single();

  if (error || !data) {
    console.error("Error al crear documento:", error?.message);
    return NextResponse.json(
      { error: "No se pudo crear el documento." },
      { status: 500 },
    );
  }

  return NextResponse.json({ doc: rowToMeta(data) }, { status: 201 });
}
