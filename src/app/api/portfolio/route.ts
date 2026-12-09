import { NextResponse, type NextRequest } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { PortfolioError, readPortfolio, savePortfolio, validateContent } from "@/lib/portfolio/github";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof PortfolioError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error("Portfolio:", e);
  return NextResponse.json({ error: "No se pudo completar la operación." }, { status: 500 });
}

export async function GET() {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  try {
    return NextResponse.json(await readPortfolio());
  } catch (e) {
    return fail(e);
  }
}

export async function POST(request: NextRequest) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  try {
    const body = (await request.json()) as { content?: unknown; contentSha?: unknown; files?: unknown };
    const files = Array.isArray(body.files) ? (body.files as { path: string; sha: string }[]) : [];
    if (typeof body.contentSha !== "string" || files.length > 200)
      throw new PortfolioError("Petición no válida.", 400);
    const result = await savePortfolio({
      content: validateContent(body.content),
      contentSha: body.contentSha,
      files: files.map((f) => ({ path: String(f.path), sha: String(f.sha) })),
      author: ctx.user.email || "Cerebral Carlox",
    });
    return NextResponse.json(result);
  } catch (e) {
    return fail(e);
  }
}
