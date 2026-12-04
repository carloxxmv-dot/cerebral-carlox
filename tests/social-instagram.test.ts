import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  buildInstagramAuthorizeUrl,
  verifyMetaSignedRequest,
} from "../src/lib/social/instagram";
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
    "instagram_business_basic,instagram_business_content_publish",
  );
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
