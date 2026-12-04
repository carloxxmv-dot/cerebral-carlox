import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, configured: false, message: "Supabase environment variables not configured" },
      { status: 503 }
    );
  }

  const { error } = await supabase.from("organizations").select("id", { count: "exact", head: true });
  if (error) {
    return NextResponse.json(
      { ok: false, configured: true, message: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, configured: true });
}
