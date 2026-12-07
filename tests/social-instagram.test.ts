import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  UNIFIED_SCOPES,
  buildInstagramAuthorizeUrl,
  isInsightsPermissionError,
  parseMediaInsightsEntries,
  verifyMetaSignedRequest,
} from "../src/lib/social/instagram";
import {
  buildInstagramAgentReportMarkdown,
  computeEngagementRatePct,
  formatWatchTimeMs,
  type InstagramAnalyticsPayload,
} from "../src/lib/social/analytics-report";
import {
  isSafeHttpsUrl,
  localDateTimeToUtcIso,
  resolveInstagramMediaKind,
} from "../src/lib/social/schedule";

test("buildInstagramAuthorizeUrl generates Meta Unified Login URL when config_id is present", () => {
  const url = new URL(
    buildInstagramAuthorizeUrl({
      appId: "1862260834803174",
      redirectUri: "https://www.cmvconsole.es/api/social/instagram/callback",
      state: "state123",
      loginConfigId: "1135973722750652",
    }),
  );
  assert.equal(url.origin, "https://www.facebook.com");
  assert.equal(url.pathname, "/dialog/oauth");
  assert.equal(url.searchParams.get("client_id"), "1862260834803174");
  assert.equal(url.searchParams.get("config_id"), "1135973722750652");
  assert.equal(url.searchParams.get("override_default_response_type"), "true");
  assert.equal(url.searchParams.get("state"), "state123");
});

test("buildInstagramAuthorizeUrl falls back to Instagram Login when no config_id", () => {
  const url = new URL(
    buildInstagramAuthorizeUrl({
      appId: "app-ig-1",
      redirectUri: "https://www.cmvconsole.es/api/social/instagram/callback",
      state: "state456",
    }),
  );
  assert.equal(url.origin, "https://www.instagram.com");
  assert.equal(url.pathname, "/oauth/authorize");
  assert.equal(
    url.searchParams.get("scope"),
    "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights",
  );
  assert.ok(UNIFIED_SCOPES.includes("instagram_manage_insights"));
});

test("verifyMetaSignedRequest validates genuine HMAC signatures and rejects tampering", () => {
  const secret = "test_meta_app_secret_123456";
  const payload = Buffer.from(JSON.stringify({ user_id: "17841405309211844" })).toString(
    "base64url",
  );
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  const signedRequest = `${sig}.${payload}`;

  const parsed = verifyMetaSignedRequest(signedRequest, secret);
  assert.equal(parsed.userId, "17841405309211844");

  assert.throws(() => verifyMetaSignedRequest(`${sig}.${payload}`, "wrong_secret"));
  assert.throws(() => verifyMetaSignedRequest("invalid.payload", secret));
});

test("localDateTimeToUtcIso converts Europe/Madrid winter and summer times accurately", () => {
  assert.equal(
    localDateTimeToUtcIso("2026-12-04T18:30", "Europe/Madrid"),
    "2026-12-04T17:30:00.000Z",
  );
  assert.equal(
    localDateTimeToUtcIso("2026-07-15T18:30", "Europe/Madrid"),
    "2026-07-15T16:30:00.000Z",
  );
  assert.throws(() => localDateTimeToUtcIso("not-a-date", "Europe/Madrid"));
});

test("resolveInstagramMediaKind and isSafeHttpsUrl validate social inputs", () => {
  assert.equal(resolveInstagramMediaKind("reel", 1), "reel");
  assert.equal(resolveInstagramMediaKind("post", 3), "carousel");
  assert.equal(resolveInstagramMediaKind("post", 1), "image");
  assert.equal(isSafeHttpsUrl("https://cdn.example.com/photo.jpg"), true);
  assert.equal(isSafeHttpsUrl("http://insecure.example.com/photo.jpg"), false);
  assert.equal(isSafeHttpsUrl("javascript:alert(1)"), false);
});

test("parseMediaInsightsEntries and isInsightsPermissionError parse Meta payloads cleanly", () => {
  const parsed = parseMediaInsightsEntries([
    { name: "views", values: [{ value: 1840 }] },
    { name: "reach", total_value: { value: 1420 } },
    { name: "saved", values: [{ value: 42 }] },
    { name: "shares", values: [{ value: 19 }] },
    { name: "total_interactions", values: [{ value: 185 }] },
    { name: "ig_reels_avg_watch_time", values: [{ value: 6420 }] },
    { name: "ig_reels_video_view_total_time", values: [{ value: 9120000 }] },
  ]);

  assert.equal(parsed.views, 1840);
  assert.equal(parsed.reach, 1420);
  assert.equal(parsed.saved, 42);
  assert.equal(parsed.shares, 19);
  assert.equal(parsed.totalInteractions, 185);
  assert.equal(parsed.avgWatchTimeMs, 6420);
  assert.equal(parsed.totalWatchTimeMs, 9120000);

  assert.equal(
    isInsightsPermissionError("(#10) Application does not have permission for this action"),
    true,
  );
  assert.equal(isInsightsPermissionError("Unsupported metric for media"), false);
});

test("analytics-report builds agent markdown with video insights and engagement rate", () => {
  const payload: InstagramAnalyticsPayload = {
    connectedCount: 1,
    permissionMissing: false,
    accounts: [
      {
        id: "102171889201241",
        username: "clinicafcsalud",
        name: "Clínica FCsalud",
        followersCount: 959,
        mediaCount: 32,
        profilePictureUrl: null,
        brandId: "brand-1",
        brandName: "Clínica FCsalud",
        connectionId: "conn-1",
        insights: {
          since: "2026-11-10",
          until: "2026-12-07",
          reach: 12400,
          views: 19800,
          totalInteractions: 980,
          accountsEngaged: 610,
          profileViews: 320,
          profileLinksTaps: 44,
          follows: 28,
          dailySeries: [{ date: "2026-12-06", reach: 540, views: 890, follows: 2 }],
        },
      },
    ],
    dailySeries: [{ date: "2026-12-06", reach: 540, views: 890, follows: 2 }],
    videosSummary: {
      count: 1,
      totalViews: 4200,
      totalReach: 3100,
      totalLikes: 116,
      totalComments: 8,
      totalSaved: 45,
      totalShares: 12,
      avgWatchTimeMs: 7300,
    },
    media: [
      {
        id: "m1",
        caption: "Receso posterior de tobillo con ecografía",
        mediaType: "VIDEO",
        mediaProductType: "REELS",
        mediaUrl: null,
        thumbnailUrl: null,
        permalink: "https://www.instagram.com/reel/abc/",
        timestamp: "2026-12-03T10:00:00+0000",
        likeCount: 116,
        commentsCount: 8,
        brandId: "brand-1",
        brandName: "Clínica FCsalud",
        accountId: "102171889201241",
        accountUsername: "clinicafcsalud",
        isVideo: true,
        insights: {
          views: 4200,
          reach: 3100,
          saved: 45,
          shares: 12,
          totalInteractions: 181,
          avgWatchTimeMs: 7300,
          totalWatchTimeMs: 1200000,
        },
      },
    ],
    errors: [],
  };

  assert.equal(formatWatchTimeMs(7300), "7,3 s");
  assert.equal(computeEngagementRatePct(payload.media[0]), 5.8);

  const md = buildInstagramAgentReportMarkdown(payload, "Clínica FCsalud");
  assert.match(md, /@clinicafcsalud/);
  assert.match(md, /Views: 4\.?200/);
  assert.match(md, /Guardados: 45/);
  assert.match(md, /Retención media: 7,3 s/);
  assert.match(md, /Receso posterior de tobillo con ecografía/);
});
