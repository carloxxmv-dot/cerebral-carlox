import { NextResponse, type NextRequest } from "next/server";
import { parseWorkspace } from "@/lib/local/model";
import { requireUserOrg } from "@/lib/supabase/org";

export async function GET() {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  const { data, error } = await ctx.supabase
    .from("workspaces")
    .select(
      "schema_version, display_name, dark_mode, selected_brand_id, brands, posts, agents, skills, hooks, metrics, revision, updated_at",
    )
    .eq("organization_id", ctx.organizationId)
    .maybeSingle();

  if (error) {
    console.error("Error al leer workspace en Supabase:", error.message);
    return NextResponse.json(
      { error: "No se pudo leer el espacio desde Supabase." },
      { status: 500 },
    );
  }

  if (!data) {
    return NextResponse.json({ exists: false, workspace: null });
  }

  try {
    const workspace = parseWorkspace({
      schema: data.schema_version ?? 1,
      displayName: data.display_name,
      darkMode: data.dark_mode,
      selectedBrandId: data.selected_brand_id,
      brands: data.brands,
      posts: data.posts,
      agents: data.agents,
      skills: data.skills,
      hooks: data.hooks,
      metrics: data.metrics,
    });
    return NextResponse.json({
      exists: true,
      revision: data.revision,
      updatedAt: data.updated_at,
      workspace,
    });
  } catch (parseErr) {
    console.error("Workspace remoto corrupto:", parseErr);
    return NextResponse.json(
      { error: "Los datos guardados en Supabase tienen un formato inválido." },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Cuerpo JSON no válido." },
      { status: 400 },
    );
  }

  const payload =
    body && typeof body === "object" && "workspace" in body
      ? (body as { workspace: unknown }).workspace
      : body;

  let workspace;
  try {
    workspace = parseWorkspace(payload);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Los datos del espacio no son válidos.",
      },
      { status: 400 },
    );
  }

  const { data, error } = await ctx.supabase
    .from("workspaces")
    .upsert(
      {
        organization_id: ctx.organizationId,
        schema_version: workspace.schema,
        display_name: workspace.displayName,
        dark_mode: workspace.darkMode,
        selected_brand_id: workspace.selectedBrandId,
        brands: workspace.brands,
        posts: workspace.posts,
        agents: workspace.agents,
        skills: workspace.skills,
        hooks: workspace.hooks,
        metrics: workspace.metrics,
        updated_by: ctx.user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id" },
    )
    .select("revision, updated_at")
    .single();

  if (error) {
    console.error("Error al guardar workspace en Supabase:", error.message);
    return NextResponse.json(
      { error: "No se pudo guardar el espacio en Supabase." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    revision: data.revision,
    updatedAt: data.updated_at,
  });
}
