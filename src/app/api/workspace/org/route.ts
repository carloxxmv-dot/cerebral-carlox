import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";

export async function GET() {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  return NextResponse.json({
    organizationId: ctx.organizationId,
    role: ctx.role,
    email: ctx.user.email ?? null,
  });
}
