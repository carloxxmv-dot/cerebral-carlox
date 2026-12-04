import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireUserOrg();
  if (!auth.ok) return auth.response;

  if (auth.role === "reader") {
    return NextResponse.json(
      { error: "Tu rol es de solo lectura y no puede desconectar cuentas." },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Falta el identificador de conexión" }, { status: 400 });
  }

  const { error } = await auth.supabase
    .from("social_connections")
    .delete()
    .eq("id", id)
    .eq("organization_id", auth.organizationId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
