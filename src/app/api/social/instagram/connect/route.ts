import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { isTokenEncryptionConfigured } from "@/lib/supabase/crypto";
import { buildInstagramAuthorizeUrl, getInstagramAppConfig } from "@/lib/social/instagram";

function settingsErrorRedirect(origin: string, reason: string) {
  const url = new URL("/ajustes", origin);
  url.searchParams.set("social", "instagram");
  url.searchParams.set("status", "error");
  url.searchParams.set("reason", reason);
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const auth = await requireUserOrg();
  if (!auth.ok) return auth.response;

  const reqUrl = new URL(request.url);
  const origin = reqUrl.origin;

  if (auth.role === "reader") {
    return settingsErrorRedirect(origin, "Tu rol es de solo lectura.");
  }

  const brandId = reqUrl.searchParams.get("brandId")?.trim() ?? "";
  if (!brandId) {
    return settingsErrorRedirect(origin, "Selecciona primero una marca para vincular Instagram.");
  }

  const igConfig = getInstagramAppConfig(origin);
  if (!igConfig.configured) {
    return settingsErrorRedirect(
      origin,
      "Falta configurar INSTAGRAM_APP_ID o INSTAGRAM_APP_SECRET en Vercel.",
    );
  }

  if (!isTokenEncryptionConfigured()) {
    return settingsErrorRedirect(
      origin,
      "Falta configurar SOCIAL_TOKEN_ENCRYPTION_KEY en Vercel.",
    );
  }

  const state = randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  const { error: insertError } = await auth.supabase.from("oauth_states").insert({
    state,
    organization_id: auth.organizationId,
    user_id: auth.user.id,
    brand_id: brandId,
    provider: "instagram",
    redirect_uri: igConfig.redirectUri,
    expires_at: expiresAt,
  });

  if (insertError) {
    return settingsErrorRedirect(origin, `No se pudo iniciar OAuth: ${insertError.message}`);
  }

  const authorizeUrl = buildInstagramAuthorizeUrl({
    appId: igConfig.appId,
    redirectUri: igConfig.redirectUri,
    state,
    loginConfigId: igConfig.loginConfigId || undefined,
  });

  return NextResponse.redirect(authorizeUrl);
}
