import { NextResponse, type NextRequest } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { PortfolioError, publishState } from "@/lib/portfolio/github";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  try {
    const state = await publishState(request.nextUrl.searchParams.get("commit") || "");
    return NextResponse.json({ state });
  } catch (e) {
    const status = e instanceof PortfolioError ? e.status : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
