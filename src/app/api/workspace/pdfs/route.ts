import { NextResponse, type NextRequest } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";

function rowToPdfMeta(row: {
  id: string;
  title: string;
  filename: string;
  size_bytes: number;
  page_count: number;
  favorite: boolean;
  created_at: string;
  updated_at: string;
}) {
  return {
    id: row.id,
    title: row.title,
    filename: row.filename,
    size: Number(row.size_bytes),
    pageCount: row.page_count,
    favorite: Boolean(row.favorite),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET() {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  const { data, error } = await ctx.supabase
    .from("pdf_documents")
    .select(
      "id, title, filename, size_bytes, page_count, favorite, created_at, updated_at",
    )
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error al listar PDFs:", error.message);
    return NextResponse.json(
      { error: "No se pudo cargar la biblioteca PDF." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    pdfs: (data ?? []).map(rowToPdfMeta),
  });
}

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
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 300)
      : "Documento";
  const filename =
    typeof body.filename === "string" && body.filename.trim()
      ? body.filename.trim().slice(0, 300)
      : `${title}.pdf`;
  const size =
    typeof body.size === "number" && Number.isFinite(body.size) && body.size > 0
      ? Math.floor(body.size)
      : 0;
  const pageCount =
    typeof body.pageCount === "number" &&
    Number.isInteger(body.pageCount) &&
    body.pageCount > 0
      ? body.pageCount
      : 1;
  const objectKey =
    typeof body.objectKey === "string" &&
    body.objectKey.startsWith(`${ctx.organizationId}/`)
      ? body.objectKey
      : `${ctx.organizationId}/pdfs/${id}.pdf`;

  const now = new Date().toISOString();
  const { data, error } = await ctx.supabase
    .from("pdf_documents")
    .insert({
      id,
      organization_id: ctx.organizationId,
      title,
      filename,
      size_bytes: size,
      page_count: pageCount,
      favorite: body.favorite === true,
      object_key: objectKey,
      annotations: {},
      created_by: ctx.user.id,
      created_at: now,
      updated_at: now,
    })
    .select(
      "id, title, filename, size_bytes, page_count, favorite, created_at, updated_at",
    )
    .single();

  if (error || !data) {
    console.error("Error al registrar PDF:", error?.message);
    return NextResponse.json(
      { error: "No se pudo guardar el registro del PDF." },
      { status: 500 },
    );
  }

  return NextResponse.json({ pdf: rowToPdfMeta(data) }, { status: 201 });
}
