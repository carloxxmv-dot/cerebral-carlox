import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { encryptSecret, isTokenEncryptionConfigured } from "@/lib/supabase/crypto";
import {
  exchangeCodeForInstagramToken,
  exchangeForLongLivedToken,
  exchangeUnifiedCodeForToken,
  fetchInstagramProfile,
  fetchUnifiedInstagramAccounts,
  getInstagramAppConfig,
  INSTAGRAM_SCOPES,
  UNIFIED_SCOPES,
} from "@/lib/social/instagram";

function settingsRedirect(origin: string, params: Record<string, string>) {
  const url = new URL("/ajustes", origin);
  url.searchParams.set("social", "instagram");
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const reqUrl = new URL(request.url);
  const origin = reqUrl.origin;

  const oauthError = reqUrl.searchParams.get("error");
  if (oauthError) {
    const desc = reqUrl.searchParams.get("error_description") || oauthError;
    console.error("[instagram/callback] Meta OAuth error:", desc);
    return settingsRedirect(origin, { status: "error", reason: desc });
  }

  const rawCode = reqUrl.searchParams.get("code")?.trim() ?? "";
  const code = rawCode.replace(/#_$/, "");
  const state = reqUrl.searchParams.get("state")?.trim() ?? "";

  if (!code || !state) {
    console.error("[instagram/callback] Missing code or state");
    return settingsRedirect(origin, {
      status: "error",
      reason: "Meta no devolvió el código o el estado OAuth.",
    });
  }

  const auth = await requireUserOrg();
  if (!auth.ok) {
    return settingsRedirect(origin, {
      status: "error",
      reason: "Tu sesión en CMV Console expiró durante la autorización.",
    });
  }

  if (auth.role === "reader") {
    return settingsRedirect(origin, {
      status: "error",
      reason: "Tu rol es de solo lectura.",
    });
  }

  const igConfig = getInstagramAppConfig(origin);
  if (!igConfig.configured || !isTokenEncryptionConfigured()) {
    return settingsRedirect(origin, {
      status: "error",
      reason: "Falta configuración de credenciales o cifrado en el servidor.",
    });
  }

  const { data: stateRow, error: stateError } = await auth.supabase
    .from("oauth_states")
    .select("id, brand_id, redirect_uri, expires_at, consumed_at")
    .eq("state", state)
    .eq("organization_id", auth.organizationId)
    .eq("user_id", auth.user.id)
    .eq("provider", "instagram")
    .maybeSingle();

  if (stateError || !stateRow) {
    return settingsRedirect(origin, {
      status: "error",
      reason: "Estado OAuth no encontrado o no válido.",
    });
  }

  if (stateRow.consumed_at || new Date(stateRow.expires_at).getTime() < Date.now()) {
    return settingsRedirect(origin, {
      status: "error",
      reason: "El enlace de autorización ha caducado o ya fue usado.",
    });
  }

  const { error: consumeError } = await auth.supabase
    .from("oauth_states")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", stateRow.id)
    .is("consumed_at", null);

  if (consumeError) {
    return settingsRedirect(origin, {
      status: "error",
      reason: "No se pudo validar el uso único del estado OAuth.",
    });
  }

  try {
    let brandName = "";
    const { data: wsRow } = await auth.supabase
      .from("workspaces")
      .select("brands")
      .eq("organization_id", auth.organizationId)
      .maybeSingle();

    if (wsRow && Array.isArray(wsRow.brands)) {
      const matched = (wsRow.brands as Array<{ id?: string; name?: string }>).find(
        (b) => b.id === stateRow.brand_id,
      );
      if (matched?.name) {
        brandName = matched.name;
      }
    }

    const capabilities = {
      image: true,
      reel: true,
      carousel: true,
      story: false,
      directMessage: false,
    };

    const redirectUsed = stateRow.redirect_uri || igConfig.redirectUri;

    if (igConfig.mode === "unified") {
      const tokenRes = await exchangeUnifiedCodeForToken({
        appId: igConfig.appId,
        appSecret: igConfig.appSecret,
        redirectUri: redirectUsed,
        code,
      });

      const accounts = await fetchUnifiedInstagramAccounts(
        tokenRes.accessToken,
        igConfig.appId,
        igConfig.appSecret,
      );
      const encryptedAccessToken = encryptSecret(tokenRes.accessToken);
      const expiresAt = tokenRes.expiresIn
        ? new Date(Date.now() + tokenRes.expiresIn * 1000).toISOString()
        : null;

      const rows = accounts.map((acc) => ({
        organization_id: auth.organizationId,
        brand_id: stateRow.brand_id,
        brand_name: brandName,
        provider: "instagram",
        account_id: acc.accountId,
        account_username: acc.username,
        account_type: acc.accountType,
        scopes: [...UNIFIED_SCOPES],
        capabilities,
        encrypted_access_token: encryptedAccessToken,
        token_expires_at: expiresAt,
        status: "active",
        last_error: null,
        connected_by: auth.user.id,
        updated_at: new Date().toISOString(),
      }));

      const { error: upsertError } = await auth.supabase
        .from("social_connections")
        .upsert(rows, { onConflict: "organization_id,brand_id,provider,account_id" });

      if (upsertError) {
        return settingsRedirect(origin, {
          status: "error",
          reason: `No se pudo guardar la conexión: ${upsertError.message}`,
        });
      }

      return settingsRedirect(origin, {
        status: "connected",
        username: accounts.map((a) => a.username).join(", "),
      });
    }

    const shortToken = await exchangeCodeForInstagramToken({
      appId: igConfig.appId,
      appSecret: igConfig.appSecret,
      redirectUri: redirectUsed,
      code,
    });

    const longToken = await exchangeForLongLivedToken({
      appSecret: igConfig.appSecret,
      shortLivedToken: shortToken.accessToken,
    });

    const profile = await fetchInstagramProfile(longToken.accessToken);
    const expiresAt = new Date(Date.now() + longToken.expiresIn * 1000).toISOString();
    const encryptedAccessToken = encryptSecret(longToken.accessToken);

    const { error: upsertError } = await auth.supabase
      .from("social_connections")
      .upsert(
        {
          organization_id: auth.organizationId,
          brand_id: stateRow.brand_id,
          brand_name: brandName,
          provider: "instagram",
          account_id: profile.accountId,
          account_username: profile.username,
          account_type: profile.accountType || "BUSINESS",
          scopes: [...INSTAGRAM_SCOPES],
          capabilities,
          encrypted_access_token: encryptedAccessToken,
          token_expires_at: expiresAt,
          status: "active",
          last_error: null,
          connected_by: auth.user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "organization_id,brand_id,provider,account_id" },
      );

    if (upsertError) {
      return settingsRedirect(origin, {
        status: "error",
        reason: `No se pudo guardar la conexión: ${upsertError.message}`,
      });
    }

    return settingsRedirect(origin, {
      status: "connected",
      username: profile.username,
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Error inesperado al conectar Instagram.";
    console.error("[instagram/callback] Failed:", reason);
    return settingsRedirect(origin, {
      status: "error",
      reason,
    });
  }
}
