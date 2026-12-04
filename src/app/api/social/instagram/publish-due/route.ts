import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { processDuePublishJobs } from "@/lib/social/publisher";

export async function POST() {
  const auth = await requireUserOrg();
  if (!auth.ok) return auth.response;

  if (auth.role === "reader") {
    return NextResponse.json(
      { error: "Tu rol es de solo lectura y no puede ejecutar envíos." },
      { status: 403 },
    );
  }

  try {
    const summary = await processDuePublishJobs(auth.supabase, auth.organizationId);
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "No se pudo procesar la cola." },
      { status: 500 },
    );
  }
}
