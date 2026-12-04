import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { decryptSecret } from "@/lib/supabase/crypto";
import {
  fetchInstagramAccountDetails,
  fetchInstagramRecentMedia,
  type InstagramAccountDetails,
  type InstagramMediaItem,
} from "@/lib/social/instagram";

export async function GET(request: Request) {
  const auth = await requireUserOrg();
  if (!auth.ok) return auth.response;

  const reqUrl = new URL(request.url);
  const brandId = reqUrl.searchParams.get("brandId")?.trim() ?? "";

  let query = auth.supabase
    .from("social_connections")
    .select(
      "id, brand_id, brand_name, account_id, account_username, account_type, encrypted_access_token, status",
    )
    .eq("organization_id", auth.organizationId)
    .eq("provider", "instagram")
    .eq("status", "active");

  if (brandId) {
    query = query.eq("brand_id", brandId);
  }

  const { data: rows, error } = await query.order("created_at", { ascending: false });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const accounts: Array<InstagramAccountDetails & { brandId: string; connectionId: string }> = [];
  const media: Array<
    InstagramMediaItem & { brandId: string; accountId: string; accountUsername: string }
  > = [];
  const errors: string[] = [];

  for (const row of rows ?? []) {
    try {
      const token = decryptSecret(row.encrypted_access_token);
      const apiMode =
        row.account_type === "BUSINESS_UNIFIED" || process.env.INSTAGRAM_LOGIN_CONFIG_ID
          ? "unified"
          : "instagram";

      const details = await fetchInstagramAccountDetails({
        accountId: row.account_id,
        accessToken: token,
        apiMode,
      });
      accounts.push({
        ...details,
        brandId: row.brand_id,
        connectionId: row.id,
      });

      const items = await fetchInstagramRecentMedia({
        accountId: row.account_id,
        accessToken: token,
        apiMode,
        limit: 24,
      });
      for (const item of items) {
        media.push({
          ...item,
          brandId: row.brand_id,
          accountId: row.account_id,
          accountUsername: details.username || row.account_username,
        });
      }
    } catch (err) {
      errors.push(
        `@${row.account_username || row.account_id}: ${
          err instanceof Error ? err.message : "No se pudieron cargar sus datos"
        }`,
      );
    }
  }

  media.sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));

  return NextResponse.json({
    connectedCount: (rows ?? []).length,
    accounts,
    media,
    errors,
  });
}
