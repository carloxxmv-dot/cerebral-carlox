import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { isTokenEncryptionConfigured } from "@/lib/supabase/crypto";
import { getInstagramAppConfig } from "@/lib/social/instagram";

export async function GET(request: Request) {
  const auth = await requireUserOrg();
  if (!auth.ok) return auth.response;

  const origin = new URL(request.url).origin;
  const igConfig = getInstagramAppConfig(origin);

  const { data: connections, error } = await auth.supabase
    .from("social_connections")
    .select(
      "id, brand_id, brand_name, provider, account_id, account_username, account_type, scopes, capabilities, token_expires_at, status, last_error, created_at, updated_at",
    )
    .eq("organization_id", auth.organizationId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: recentJobs } = await auth.supabase
    .from("publish_jobs")
    .select(
      "id, brand_id, post_id, provider, media_kind, status, scheduled_for, remote_media_id, remote_permalink, last_error, published_at, created_at",
    )
    .eq("organization_id", auth.organizationId)
    .order("created_at", { ascending: false })
    .limit(20);

  return NextResponse.json({
    connections: connections ?? [],
    recentJobs: recentJobs ?? [],
    providers: {
      instagram: {
        configured: igConfig.configured,
        encryptionConfigured: isTokenEncryptionConfigured(),
        redirectUri: igConfig.redirectUri,
      },
    },
  });
}
