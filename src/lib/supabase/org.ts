import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "./server";

export type OrgContext =
  | {
      ok: true;
      supabase: SupabaseClient;
      user: User;
      organizationId: string;
      role: string;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireUserOrg(): Promise<OrgContext> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Supabase no está configurado en este entorno." },
        { status: 503 },
      ),
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sesión requerida." },
        { status: 401 },
      ),
    };
  }

  const { data: membership, error: memberError } = await supabase
    .from("memberships")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (memberError) {
    console.error("Error al consultar membresía:", memberError.message);
    return {
      ok: false,
      response: NextResponse.json(
        { error: "No se pudo comprobar tu organización." },
        { status: 500 },
      ),
    };
  }

  if (membership?.organization_id) {
    return {
      ok: true,
      supabase,
      user,
      organizationId: membership.organization_id,
      role: membership.role,
    };
  }

  const { data: bootstrapped, error: bootError } = await supabase.rpc(
    "bootstrap_user_workspace",
  );

  if (bootError) {
    console.error("Error al crear espacio inicial:", bootError.message);
    return {
      ok: false,
      response: NextResponse.json(
        { error: "No se pudo inicializar tu organización." },
        { status: 500 },
      ),
    };
  }

  const row = Array.isArray(bootstrapped) ? bootstrapped[0] : bootstrapped;
  if (!row?.organization_id) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "No se pudo resolver tu organización." },
        { status: 500 },
      ),
    };
  }

  return {
    ok: true,
    supabase,
    user,
    organizationId: row.organization_id as string,
    role: (row.role as string) || "owner",
  };
}
