import { NextResponse } from "next/server";
import { requireUserOrg } from "@/lib/supabase/org";
import { decryptSecret } from "@/lib/supabase/crypto";
import {
  enrichInstagramMediaWithInsights,
  fetchInstagramAccountDetails,
  fetchInstagramAccountInsights,
  fetchInstagramRecentMedia,
  type InstagramAccountDetails,
  type InstagramAccountInsights,
  type InstagramDailyInsightPoint,
  type InstagramMediaItem,
} from "@/lib/social/instagram";

export async function GET(request: Request) {
  const auth = await requireUserOrg();
  if (!auth.ok) return auth.response;

  const reqUrl = new URL(request.url);
  const brandId = reqUrl.searchParams.get("brandId")?.trim() ?? "";
  const includeInsights =
    reqUrl.searchParams.get("includeInsights") === "1" ||
    reqUrl.searchParams.get("includeInsights") === "true";
  const since = reqUrl.searchParams.get("since")?.trim() ?? "";
  const until = reqUrl.searchParams.get("until")?.trim() ?? "";
  const limitRaw = Number(reqUrl.searchParams.get("limit") ?? "24");
  const limit = Number.isFinite(limitRaw) ? Math.min(50, Math.max(1, Math.trunc(limitRaw))) : 24;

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

  const accounts: Array<
    InstagramAccountDetails & {
      brandId: string;
      brandName: string;
      connectionId: string;
      insights?: InstagramAccountInsights;
    }
  > = [];
  const media: Array<
    InstagramMediaItem & {
      brandId: string;
      brandName: string;
      accountId: string;
      accountUsername: string;
      isVideo: boolean;
    }
  > = [];
  const dailyMap = new Map<string, InstagramDailyInsightPoint>();
  const errors: string[] = [];
  const warnings: string[] = [];
  let permissionMissing = false;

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

      let accountInsights: InstagramAccountInsights | undefined;
      if (includeInsights) {
        accountInsights = await fetchInstagramAccountInsights({
          accountId: row.account_id,
          accessToken: token,
          apiMode,
          since: since || null,
          until: until || null,
        });
        if (accountInsights.permissionMissing) {
          permissionMissing = true;
        }
        if (accountInsights.warning) {
          warnings.push(`@${details.username || row.account_username}: ${accountInsights.warning}`);
        }
        for (const pt of accountInsights.dailySeries) {
          const prev = dailyMap.get(pt.date) ?? {
            date: pt.date,
            reach: null,
            views: null,
            follows: null,
          };
          dailyMap.set(pt.date, {
            date: pt.date,
            reach: pt.reach !== null ? (prev.reach ?? 0) + pt.reach : prev.reach,
            views: pt.views !== null ? (prev.views ?? 0) + pt.views : prev.views,
            follows: pt.follows !== null ? (prev.follows ?? 0) + pt.follows : prev.follows,
          });
        }
      }

      accounts.push({
        ...details,
        brandId: row.brand_id,
        brandName: row.brand_name,
        connectionId: row.id,
        ...(accountInsights ? { insights: accountInsights } : {}),
      });

      const rawItems = await fetchInstagramRecentMedia({
        accountId: row.account_id,
        accessToken: token,
        apiMode,
        limit,
      });

      let items = rawItems;
      if (includeInsights && rawItems.length > 0 && !accountInsights?.permissionMissing) {
        const enriched = await enrichInstagramMediaWithInsights({
          items: rawItems,
          accessToken: token,
          apiMode,
          concurrency: 6,
        });
        items = enriched.items;
        if (enriched.permissionMissing) {
          permissionMissing = true;
          if (enriched.permissionError) {
            warnings.push(`@${details.username || row.account_username}: ${enriched.permissionError}`);
          }
        }
      }

      for (const item of items) {
        const isVideo = item.mediaProductType === "REELS" || item.mediaType === "VIDEO";
        media.push({
          ...item,
          brandId: row.brand_id,
          brandName: row.brand_name,
          accountId: row.account_id,
          accountUsername: details.username || row.account_username,
          isVideo,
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
  const dailySeries = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  const videos = media.filter((m) => m.isVideo);
  const watchTimes = videos
    .map((v) => v.insights?.avgWatchTimeMs ?? null)
    .filter((n): n is number => n !== null && n > 0);
  const videosSummary = {
    count: videos.length,
    totalViews: videos.reduce((acc, v) => acc + (v.insights?.views ?? 0), 0),
    totalReach: videos.reduce((acc, v) => acc + (v.insights?.reach ?? 0), 0),
    totalLikes: videos.reduce((acc, v) => acc + (v.likeCount ?? 0), 0),
    totalComments: videos.reduce((acc, v) => acc + (v.commentsCount ?? 0), 0),
    totalSaved: videos.reduce((acc, v) => acc + (v.insights?.saved ?? 0), 0),
    totalShares: videos.reduce((acc, v) => acc + (v.insights?.shares ?? 0), 0),
    avgWatchTimeMs: watchTimes.length
      ? Math.round(watchTimes.reduce((a, b) => a + b, 0) / watchTimes.length)
      : null,
  };

  return NextResponse.json({
    connectedCount: (rows ?? []).length,
    permissionMissing,
    accounts,
    dailySeries,
    videosSummary,
    media,
    warnings,
    errors,
  });
}
