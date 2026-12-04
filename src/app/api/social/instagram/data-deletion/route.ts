import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { getInstagramAppConfig, verifyMetaSignedRequest } from "@/lib/social/instagram";

export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  const igConfig = getInstagramAppConfig(origin);

  if (!igConfig.appSecret) {
    return NextResponse.json(
      { error: "INSTAGRAM_APP_SECRET no está configurado" },
      { status: 503 },
    );
  }

  let signedRequest = "";
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/x-www-form-urlencoded")) {
    const raw = await request.text();
    signedRequest = new URLSearchParams(raw).get("signed_request") ?? "";
  } else if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const field = form.get("signed_request");
    signedRequest = typeof field === "string" ? field : "";
  } else {
    const body = (await request.json().catch(() => null)) as { signed_request?: unknown } | null;
    signedRequest = typeof body?.signed_request === "string" ? body.signed_request : "";
  }

  if (!signedRequest) {
    return NextResponse.json({ error: "Falta signed_request" }, { status: 400 });
  }

  let userId: string;
  try {
    ({ userId } = verifyMetaSignedRequest(signedRequest, igConfig.appSecret));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Firma no válida" },
      { status: 400 },
    );
  }

  const confirmationCode = randomBytes(10).toString("hex");
  const supabaseUrl = getSupabaseConfig()?.url ?? "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  let deletedConnections = 0;

  if (supabaseUrl && serviceRoleKey) {
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: deletedRows } = await admin
      .from("social_connections")
      .delete()
      .eq("provider", "instagram")
      .eq("account_id", userId)
      .select("id");

    deletedConnections = Array.isArray(deletedRows) ? deletedRows.length : 0;

    await admin.from("social_deletion_requests").insert({
      confirmation_code: confirmationCode,
      provider: "instagram",
      provider_user_id: userId,
      status: "completed",
      deleted_connections: deletedConnections,
    });
  }

  const siteBase = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || origin).replace(/\/+$/, "");
  const statusUrl = `${siteBase}/legal/eliminacion-datos?code=${encodeURIComponent(confirmationCode)}`;

  return NextResponse.json({
    url: statusUrl,
    confirmation_code: confirmationCode,
  });
}
