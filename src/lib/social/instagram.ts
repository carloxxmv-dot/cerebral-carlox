import { createHmac, timingSafeEqual } from "node:crypto";

export const INSTAGRAM_GRAPH_VERSION = "v26.0";
export const META_GRAPH_VERSION = "v25.0";

export const INSTAGRAM_SCOPES = [
  "instagram_business_basic",
  "instagram_business_content_publish",
  "instagram_business_manage_insights",
] as const;

export const UNIFIED_SCOPES = [
  "instagram_basic",
  "instagram_content_publish",
  "instagram_manage_comments",
  "instagram_manage_insights",
  "instagram_manage_messages",
  "pages_read_engagement",
] as const;

export interface InstagramAppConfig {
  configured: boolean;
  mode: "unified" | "instagram";
  appId: string;
  appSecret: string;
  loginConfigId: string;
  redirectUri: string;
}

export interface InstagramProfile {
  accountId: string;
  username: string;
  accountType: string;
  name: string;
}

export interface InstagramAccountDetails {
  id: string;
  username: string;
  name: string;
  followersCount: number | null;
  mediaCount: number | null;
  profilePictureUrl: string | null;
}

export interface InstagramMediaInsights {
  views: number | null;
  reach: number | null;
  saved: number | null;
  shares: number | null;
  totalInteractions: number | null;
  avgWatchTimeMs: number | null;
  totalWatchTimeMs: number | null;
  error?: string | null;
}

export interface InstagramDailyInsightPoint {
  date: string;
  reach: number | null;
  views: number | null;
  follows: number | null;
}

export interface InstagramAccountInsights {
  since: string;
  until: string;
  reach: number | null;
  views: number | null;
  totalInteractions: number | null;
  accountsEngaged: number | null;
  profileViews: number | null;
  profileLinksTaps: number | null;
  follows: number | null;
  dailySeries: InstagramDailyInsightPoint[];
  permissionMissing?: boolean;
  warning?: string | null;
}

export interface InstagramMediaItem {
  id: string;
  caption: string;
  mediaType: string;
  mediaProductType: string;
  mediaUrl: string | null;
  thumbnailUrl: string | null;
  permalink: string | null;
  timestamp: string;
  likeCount: number | null;
  commentsCount: number | null;
  insights?: InstagramMediaInsights;
}

export interface InstagramPublishResult {
  creationId: string;
  mediaId: string;
  permalink: string | null;
}

function normalizeOrigin(raw: string): string {
  return raw.replace(/\/+$/, "");
}

export function getInstagramAppConfig(requestOrigin?: string): InstagramAppConfig {
  const appId = process.env.INSTAGRAM_APP_ID?.trim() ?? "";
  const appSecret = process.env.INSTAGRAM_APP_SECRET?.trim() ?? "";
  const loginConfigId = process.env.INSTAGRAM_LOGIN_CONFIG_ID?.trim() ?? "";
  const explicitRedirect = process.env.INSTAGRAM_REDIRECT_URI?.trim() ?? "";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? requestOrigin ?? "";
  const redirectUri = explicitRedirect
    ? explicitRedirect
    : siteUrl
      ? `${normalizeOrigin(siteUrl)}/api/social/instagram/callback`
      : "";

  return {
    configured: Boolean(appId && appSecret && redirectUri),
    mode: loginConfigId ? "unified" : "instagram",
    appId,
    appSecret,
    loginConfigId,
    redirectUri,
  };
}

export function buildInstagramAuthorizeUrl(params: {
  appId: string;
  redirectUri: string;
  state: string;
  loginConfigId?: string;
}): string {
  if (params.loginConfigId) {
    const url = new URL("https://www.facebook.com/dialog/oauth");
    url.searchParams.set("client_id", params.appId);
    url.searchParams.set("config_id", params.loginConfigId);
    url.searchParams.set("display", "page");
    url.searchParams.set("override_default_response_type", "true");
    url.searchParams.set("redirect_uri", params.redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("state", params.state);
    url.searchParams.set("prompt", "login");
    return url.toString();
  }

  const url = new URL("https://www.instagram.com/oauth/authorize");
  url.searchParams.set("enable_fb_login", "0");
  url.searchParams.set("force_authentication", "1");
  url.searchParams.set("client_id", params.appId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", INSTAGRAM_SCOPES.join(","));
  url.searchParams.set("state", params.state);
  return url.toString();
}

async function parseMetaJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch (err) {
    throw new Error(
      `Respuesta no válida de Meta (${res.status}): ${err instanceof Error ? err.message : text.slice(0, 120)}`,
    );
  }
}

async function safeMetaGet(url: URL): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url.toString(), { cache: "no-store" });
    const data = await parseMetaJson(res);
    return { ok: res.ok, data };
  } catch (err) {
    return {
      ok: false,
      data: { error: { message: err instanceof Error ? err.message : "Error de red Meta" } },
    };
  }
}

function extractMetaError(payload: Record<string, unknown>, fallback: string): string {
  const errorObj = payload.error as Record<string, unknown> | undefined;
  if (errorObj && typeof errorObj.message === "string") {
    return errorObj.message;
  }
  if (typeof payload.error_message === "string") {
    return payload.error_message;
  }
  return fallback;
}

export async function exchangeUnifiedCodeForToken(params: {
  appId: string;
  appSecret: string;
  redirectUri: string;
  code: string;
}): Promise<{ accessToken: string; expiresIn: number | null }> {
  const url = new URL(`https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token`);
  url.searchParams.set("client_id", params.appId);
  url.searchParams.set("client_secret", params.appSecret);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("code", params.code);

  const res = await fetch(url.toString(), { cache: "no-store" });
  const data = await parseMetaJson(res);
  if (!res.ok || typeof data.access_token !== "string") {
    throw new Error(extractMetaError(data, "No se pudo canjear el código OAuth en Meta"));
  }

  const expiresIn =
    typeof data.expires_in === "number" && data.expires_in > 0 ? data.expires_in : null;
  return { accessToken: data.access_token, expiresIn };
}

function pushUniqueProfile(map: Map<string, InstagramProfile>, raw: Record<string, unknown>) {
  const id =
    typeof raw.id === "string" || typeof raw.id === "number"
      ? String(raw.id)
      : typeof raw.user_id === "string" || typeof raw.user_id === "number"
        ? String(raw.user_id)
        : "";
  const username = typeof raw.username === "string" ? raw.username : "";
  const name = typeof raw.name === "string" ? raw.name : username;
  if (!id || (!username && !raw.ig_id)) return;
  if (!map.has(id)) {
    map.set(id, {
      accountId: id,
      username: username || id,
      accountType: "BUSINESS_UNIFIED",
      name: name || username || id,
    });
  }
}

export async function fetchUnifiedInstagramAccounts(
  accessToken: string,
  appId?: string,
  appSecret?: string,
): Promise<InstagramProfile[]> {
  const profiles = new Map<string, InstagramProfile>();

  const assignedUrl = new URL(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/me/assigned_instagram_accounts`,
  );
  assignedUrl.searchParams.set("fields", "id,username,name,profile_picture_url");
  assignedUrl.searchParams.set("access_token", accessToken);
  const assignedRes = await safeMetaGet(assignedUrl);
  if (assignedRes.ok && Array.isArray(assignedRes.data.data)) {
    for (const item of assignedRes.data.data as Array<Record<string, unknown>>) {
      pushUniqueProfile(profiles, item);
    }
  }
  if (profiles.size > 0) {
    return Array.from(profiles.values());
  }

  const targetIds = new Set<string>();
  const businessIds = new Set<string>();
  let grantedScopes: string[] = [];

  if (appId && appSecret) {
    const debugUrl = new URL(`https://graph.facebook.com/${META_GRAPH_VERSION}/debug_token`);
    debugUrl.searchParams.set("input_token", accessToken);
    debugUrl.searchParams.set("access_token", `${appId}|${appSecret}`);
    const debugRes = await safeMetaGet(debugUrl);
    const debugData = debugRes.data.data as Record<string, unknown> | undefined;
    if (debugRes.ok && debugData) {
      if (Array.isArray(debugData.scopes)) {
        grantedScopes = debugData.scopes.filter((s): s is string => typeof s === "string");
      }
      if (typeof debugData.client_business_id === "string" && debugData.client_business_id) {
        businessIds.add(debugData.client_business_id);
      }
      if (Array.isArray(debugData.granular_scopes)) {
        for (const gs of debugData.granular_scopes as Array<Record<string, unknown>>) {
          if (Array.isArray(gs.target_ids)) {
            for (const tid of gs.target_ids) {
              if (typeof tid === "string" || typeof tid === "number") {
                targetIds.add(String(tid));
              }
            }
          }
        }
      }
    }
  }

  for (const tid of targetIds) {
    const nodeUrl = new URL(`https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(tid)}`);
    nodeUrl.searchParams.set("fields", "id,username,name,instagram_business_account{id,username,name}");
    nodeUrl.searchParams.set("access_token", accessToken);
    const nodeRes = await safeMetaGet(nodeUrl);
    if (nodeRes.ok) {
      const igBiz = nodeRes.data.instagram_business_account as Record<string, unknown> | undefined;
      if (igBiz) {
        pushUniqueProfile(profiles, igBiz);
      } else {
        pushUniqueProfile(profiles, nodeRes.data);
      }
    }
  }
  if (profiles.size > 0) {
    return Array.from(profiles.values());
  }

  const pagesUrl = new URL(`https://graph.facebook.com/${META_GRAPH_VERSION}/me/accounts`);
  pagesUrl.searchParams.set("fields", "id,name,instagram_business_account{id,username,name}");
  pagesUrl.searchParams.set("access_token", accessToken);
  const pagesRes = await safeMetaGet(pagesUrl);
  if (pagesRes.ok && Array.isArray(pagesRes.data.data)) {
    for (const page of pagesRes.data.data as Array<Record<string, unknown>>) {
      const ig = page.instagram_business_account as Record<string, unknown> | undefined;
      if (ig) pushUniqueProfile(profiles, ig);
    }
  }
  if (profiles.size > 0) {
    return Array.from(profiles.values());
  }

  const businessesUrl = new URL(`https://graph.facebook.com/${META_GRAPH_VERSION}/me/businesses`);
  businessesUrl.searchParams.set(
    "fields",
    "id,name,owned_instagram_accounts{id,username,name},client_instagram_accounts{id,username,name}",
  );
  businessesUrl.searchParams.set("access_token", accessToken);
  const bizRes = await safeMetaGet(businessesUrl);
  if (bizRes.ok && Array.isArray(bizRes.data.data)) {
    for (const biz of bizRes.data.data as Array<Record<string, unknown>>) {
      if (typeof biz.id === "string" || typeof biz.id === "number") {
        businessIds.add(String(biz.id));
      }
      const owned = (biz.owned_instagram_accounts as { data?: Array<Record<string, unknown>> } | undefined)
        ?.data;
      const client = (biz.client_instagram_accounts as { data?: Array<Record<string, unknown>> } | undefined)
        ?.data;
      if (Array.isArray(owned)) {
        for (const acc of owned) pushUniqueProfile(profiles, acc);
      }
      if (Array.isArray(client)) {
        for (const acc of client) pushUniqueProfile(profiles, acc);
      }
    }
  }
  if (profiles.size > 0) {
    return Array.from(profiles.values());
  }

  for (const bizId of businessIds) {
    for (const edge of ["owned_instagram_accounts", "client_instagram_accounts"]) {
      const edgeUrl = new URL(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(bizId)}/${edge}`,
      );
      edgeUrl.searchParams.set("fields", "id,username,name");
      edgeUrl.searchParams.set("access_token", accessToken);
      const edgeRes = await safeMetaGet(edgeUrl);
      if (edgeRes.ok && Array.isArray(edgeRes.data.data)) {
        for (const acc of edgeRes.data.data as Array<Record<string, unknown>>) {
          pushUniqueProfile(profiles, acc);
        }
      }
    }
  }
  if (profiles.size > 0) {
    return Array.from(profiles.values());
  }

  const scopeHint = grantedScopes.length ? ` (permisos: ${grantedScopes.join(", ")})` : "";
  const apiErr = !assignedRes.ok ? extractMetaError(assignedRes.data, "") : "";
  throw new Error(
    apiErr
      ? `Meta no devolvió cuentas asignadas: ${apiErr}${scopeHint}`
      : `Meta completó el login${scopeHint}, pero no devolvió ningún identificador de cuenta profesional de Instagram. Asegúrate de marcar la cuenta de Instagram en el diálogo de Meta o añádela en Meta Business Suite.`,
  );
}

export async function exchangeCodeForInstagramToken(params: {
  appId: string;
  appSecret: string;
  redirectUri: string;
  code: string;
}): Promise<{ accessToken: string; userId: string }> {
  const body = new URLSearchParams({
    client_id: params.appId,
    client_secret: params.appSecret,
    grant_type: "authorization_code",
    redirect_uri: params.redirectUri,
    code: params.code,
  });

  const res = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    cache: "no-store",
  });

  const data = await parseMetaJson(res);
  if (!res.ok) {
    throw new Error(extractMetaError(data, "No se pudo canjear el código OAuth en Instagram"));
  }

  const entry = Array.isArray(data.data)
    ? (data.data[0] as Record<string, unknown> | undefined)
    : data;

  const accessToken = typeof entry?.access_token === "string" ? entry.access_token : "";
  const userId =
    typeof entry?.user_id === "string" || typeof entry?.user_id === "number"
      ? String(entry.user_id)
      : "";

  if (!accessToken || !userId) {
    throw new Error("Instagram no devolvió access_token o user_id tras el login");
  }

  return { accessToken, userId };
}

export async function exchangeForLongLivedToken(params: {
  appSecret: string;
  shortLivedToken: string;
}): Promise<{ accessToken: string; expiresIn: number }> {
  const url = new URL("https://graph.instagram.com/access_token");
  url.searchParams.set("grant_type", "ig_exchange_token");
  url.searchParams.set("client_secret", params.appSecret);
  url.searchParams.set("access_token", params.shortLivedToken);

  const res = await fetch(url.toString(), { cache: "no-store" });
  const data = await parseMetaJson(res);
  if (!res.ok || typeof data.access_token !== "string") {
    throw new Error(extractMetaError(data, "No se pudo obtener el token de larga duración"));
  }

  const expiresIn = typeof data.expires_in === "number" ? data.expires_in : 60 * 60 * 24 * 60;
  return { accessToken: data.access_token, expiresIn };
}

export async function refreshInstagramLongLivedToken(
  longLivedToken: string,
): Promise<{ accessToken: string; expiresIn: number }> {
  const url = new URL("https://graph.instagram.com/refresh_access_token");
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", longLivedToken);

  const res = await fetch(url.toString(), { cache: "no-store" });
  const data = await parseMetaJson(res);
  if (!res.ok || typeof data.access_token !== "string") {
    throw new Error(extractMetaError(data, "No se pudo renovar el token de Instagram"));
  }

  const expiresIn = typeof data.expires_in === "number" ? data.expires_in : 60 * 60 * 24 * 60;
  return { accessToken: data.access_token, expiresIn };
}

export async function fetchInstagramProfile(accessToken: string): Promise<InstagramProfile> {
  const url = new URL(`https://graph.instagram.com/${INSTAGRAM_GRAPH_VERSION}/me`);
  url.searchParams.set("fields", "user_id,id,username,account_type,name");
  url.searchParams.set("access_token", accessToken);

  const res = await fetch(url.toString(), { cache: "no-store" });
  const data = await parseMetaJson(res);
  if (!res.ok) {
    throw new Error(extractMetaError(data, "No se pudo consultar el perfil de Instagram"));
  }

  const accountId =
    typeof data.user_id === "string" || typeof data.user_id === "number"
      ? String(data.user_id)
      : typeof data.id === "string" || typeof data.id === "number"
        ? String(data.id)
        : "";
  const username = typeof data.username === "string" ? data.username : "";
  const accountType = typeof data.account_type === "string" ? data.account_type : "";
  const name = typeof data.name === "string" ? data.name : username;

  if (!accountId || !username) {
    throw new Error("El perfil de Instagram no devolvió identificador o usuario");
  }

  return { accountId, username, accountType, name };
}

function resolveGraphBase(apiMode: "unified" | "instagram"): string {
  return apiMode === "unified"
    ? `https://graph.facebook.com/${META_GRAPH_VERSION}`
    : `https://graph.instagram.com/${INSTAGRAM_GRAPH_VERSION}`;
}

export async function fetchInstagramAccountDetails(params: {
  accountId: string;
  accessToken: string;
  apiMode?: "unified" | "instagram";
}): Promise<InstagramAccountDetails> {
  const graphBase = resolveGraphBase(params.apiMode ?? "unified");
  const url = new URL(`${graphBase}/${encodeURIComponent(params.accountId)}`);
  url.searchParams.set("fields", "id,username,name,followers_count,media_count,profile_picture_url");
  url.searchParams.set("access_token", params.accessToken);

  const res = await fetch(url.toString(), { cache: "no-store" });
  const data = await parseMetaJson(res);
  if (!res.ok) {
    throw new Error(extractMetaError(data, "No se pudieron obtener los detalles del perfil de Instagram"));
  }

  return {
    id: typeof data.id === "string" ? data.id : params.accountId,
    username: typeof data.username === "string" ? data.username : params.accountId,
    name: typeof data.name === "string" ? data.name : "",
    followersCount: typeof data.followers_count === "number" ? data.followers_count : null,
    mediaCount: typeof data.media_count === "number" ? data.media_count : null,
    profilePictureUrl: typeof data.profile_picture_url === "string" ? data.profile_picture_url : null,
  };
}

export async function fetchInstagramRecentMedia(params: {
  accountId: string;
  accessToken: string;
  apiMode?: "unified" | "instagram";
  limit?: number;
}): Promise<InstagramMediaItem[]> {
  const graphBase = resolveGraphBase(params.apiMode ?? "unified");
  const url = new URL(`${graphBase}/${encodeURIComponent(params.accountId)}/media`);
  url.searchParams.set(
    "fields",
    "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count",
  );
  url.searchParams.set("limit", String(params.limit ?? 24));
  url.searchParams.set("access_token", params.accessToken);

  const res = await fetch(url.toString(), { cache: "no-store" });
  const data = await parseMetaJson(res);
  if (!res.ok) {
    throw new Error(extractMetaError(data, "No se pudieron obtener las publicaciones de Instagram"));
  }

  if (!Array.isArray(data.data)) {
    return [];
  }

  return (data.data as Array<Record<string, unknown>>).map((item) => ({
    id: typeof item.id === "string" ? item.id : String(item.id ?? ""),
    caption: typeof item.caption === "string" ? item.caption : "",
    mediaType: typeof item.media_type === "string" ? item.media_type : "IMAGE",
    mediaProductType:
      typeof item.media_product_type === "string" ? item.media_product_type : "FEED",
    mediaUrl: typeof item.media_url === "string" ? item.media_url : null,
    thumbnailUrl: typeof item.thumbnail_url === "string" ? item.thumbnail_url : null,
    permalink: typeof item.permalink === "string" ? item.permalink : null,
    timestamp: typeof item.timestamp === "string" ? item.timestamp : "",
    likeCount: typeof item.like_count === "number" ? item.like_count : null,
    commentsCount: typeof item.comments_count === "number" ? item.comments_count : null,
  }));
}

export function isInsightsPermissionError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("instagram_manage_insights") ||
    lower.includes("instagram_business_manage_insights") ||
    lower.includes("does not have permission") ||
    lower.includes("(#10)") ||
    lower.includes("(#200)") ||
    lower.includes("missing permissions") ||
    lower.includes("not authorized") ||
    lower.includes("requires capability")
  );
}

function toNumericInsightValue(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw;
  }
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.value === "number" && Number.isFinite(obj.value)) {
      return obj.value;
    }
  }
  return null;
}

function readInsightTotalValue(entry: Record<string, unknown>): number | null {
  const direct = toNumericInsightValue(entry.total_value);
  if (direct !== null) return direct;
  if (Array.isArray(entry.values) && entry.values.length > 0) {
    let sum = 0;
    let sawNumber = false;
    for (const point of entry.values) {
      const val = toNumericInsightValue(point);
      if (val !== null) {
        sum += val;
        sawNumber = true;
      }
    }
    return sawNumber ? sum : null;
  }
  return null;
}

export function parseMediaInsightsEntries(entries: unknown): InstagramMediaInsights {
  const result: InstagramMediaInsights = {
    views: null,
    reach: null,
    saved: null,
    shares: null,
    totalInteractions: null,
    avgWatchTimeMs: null,
    totalWatchTimeMs: null,
  };
  if (!Array.isArray(entries)) return result;

  for (const rawEntry of entries) {
    if (!rawEntry || typeof rawEntry !== "object") continue;
    const entry = rawEntry as Record<string, unknown>;
    const name = typeof entry.name === "string" ? entry.name : "";
    const val = readInsightTotalValue(entry);
    if (val === null) continue;

    if (name === "views" || (name === "plays" && result.views === null)) {
      result.views = val;
    } else if (name === "reach") {
      result.reach = val;
    } else if (name === "saved") {
      result.saved = val;
    } else if (name === "shares") {
      result.shares = val;
    } else if (name === "total_interactions") {
      result.totalInteractions = val;
    } else if (name === "ig_reels_avg_watch_time") {
      result.avgWatchTimeMs = val;
    } else if (name === "ig_reels_video_view_total_time") {
      result.totalWatchTimeMs = val;
    }
  }
  return result;
}

function resolveDateRange(sinceRaw?: string | null, untilRaw?: string | null): {
  sinceDate: string;
  untilDate: string;
  sinceUnix: number;
  untilUnix: number;
  clampedWarning: string | null;
} {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const parseDay = (raw: string | null | undefined, fallback: Date): Date => {
    if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
      const d = new Date(`${raw.trim()}T00:00:00.000Z`);
      if (!Number.isNaN(d.getTime())) return d;
    }
    return fallback;
  };

  let untilD = parseDay(untilRaw, new Date(`${todayStr}T00:00:00.000Z`));
  const maxDefaultSince = new Date(untilD.getTime() - 27 * 86_400_000);
  let sinceD = parseDay(sinceRaw, maxDefaultSince);

  if (sinceD.getTime() > untilD.getTime()) {
    const tmp = sinceD;
    sinceD = untilD;
    untilD = tmp;
  }

  let clampedWarning: string | null = null;
  const maxSpanMs = 29 * 86_400_000;
  if (untilD.getTime() - sinceD.getTime() > maxSpanMs) {
    sinceD = new Date(untilD.getTime() - maxSpanMs);
    clampedWarning = "Meta limita la consulta diaria de insights a un máximo de 30 días por ventana.";
  }

  const sinceUnix = Math.floor(sinceD.getTime() / 1000);
  const untilUnix = Math.floor((untilD.getTime() + 86_399_000) / 1000);
  return {
    sinceDate: sinceD.toISOString().slice(0, 10),
    untilDate: untilD.toISOString().slice(0, 10),
    sinceUnix,
    untilUnix,
    clampedWarning,
  };
}

async function queryInsightsNode(params: {
  graphBase: string;
  nodeId: string;
  accessToken: string;
  metrics: string[];
  extraParams?: Record<string, string>;
}): Promise<{ ok: boolean; entries: Array<Record<string, unknown>>; error: string | null }> {
  const url = new URL(`${params.graphBase}/${encodeURIComponent(params.nodeId)}/insights`);
  url.searchParams.set("metric", params.metrics.join(","));
  for (const [k, v] of Object.entries(params.extraParams ?? {})) {
    url.searchParams.set(k, v);
  }
  url.searchParams.set("access_token", params.accessToken);
  const res = await safeMetaGet(url);
  if (!res.ok) {
    return {
      ok: false,
      entries: [],
      error: extractMetaError(res.data, "No se pudieron obtener estadísticas de Instagram"),
    };
  }
  return {
    ok: true,
    entries: Array.isArray(res.data.data) ? (res.data.data as Array<Record<string, unknown>>) : [],
    error: null,
  };
}

export async function fetchInstagramAccountInsights(params: {
  accountId: string;
  accessToken: string;
  apiMode?: "unified" | "instagram";
  since?: string | null;
  until?: string | null;
}): Promise<InstagramAccountInsights> {
  const graphBase = resolveGraphBase(params.apiMode ?? "unified");
  const range = resolveDateRange(params.since, params.until);
  const summary: InstagramAccountInsights = {
    since: range.sinceDate,
    until: range.untilDate,
    reach: null,
    views: null,
    totalInteractions: null,
    accountsEngaged: null,
    profileViews: null,
    profileLinksTaps: null,
    follows: null,
    dailySeries: [],
    permissionMissing: false,
    warning: range.clampedWarning,
  };

  const windowParams = {
    period: "day",
    since: String(range.sinceUnix),
    until: String(range.untilUnix),
  };

  const totalMetricCandidates = [
    "reach",
    "views",
    "total_interactions",
    "accounts_engaged",
    "profile_views",
    "profile_links_taps",
    "follows_and_unfollows",
  ];

  let totalEntries: Array<Record<string, unknown>> = [];
  const batchTotals = await queryInsightsNode({
    graphBase,
    nodeId: params.accountId,
    accessToken: params.accessToken,
    metrics: totalMetricCandidates,
    extraParams: { ...windowParams, metric_type: "total_value" },
  });

  if (batchTotals.ok) {
    totalEntries = batchTotals.entries;
  } else if (batchTotals.error && isInsightsPermissionError(batchTotals.error)) {
    summary.permissionMissing = true;
    summary.warning = batchTotals.error;
    return summary;
  } else {
    const settled = await Promise.all(
      totalMetricCandidates.map((metric) =>
        queryInsightsNode({
          graphBase,
          nodeId: params.accountId,
          accessToken: params.accessToken,
          metrics: [metric],
          extraParams: { ...windowParams, metric_type: "total_value" },
        }),
      ),
    );
    for (const item of settled) {
      if (item.ok) {
        totalEntries.push(...item.entries);
      } else if (item.error && isInsightsPermissionError(item.error)) {
        summary.permissionMissing = true;
        summary.warning = item.error;
        return summary;
      }
    }
  }

  for (const entry of totalEntries) {
    const name = typeof entry.name === "string" ? entry.name : "";
    const val = readInsightTotalValue(entry);
    if (val === null) continue;
    if (name === "reach") summary.reach = val;
    else if (name === "views") summary.views = val;
    else if (name === "total_interactions") summary.totalInteractions = val;
    else if (name === "accounts_engaged") summary.accountsEngaged = val;
    else if (name === "profile_views") summary.profileViews = val;
    else if (name === "profile_links_taps") summary.profileLinksTaps = val;
    else if (name === "follows_and_unfollows") summary.follows = val;
  }

  const dailyByDate = new Map<string, InstagramDailyInsightPoint>();
  const upsertDaily = (date: string): InstagramDailyInsightPoint => {
    const existing = dailyByDate.get(date);
    if (existing) return existing;
    const created: InstagramDailyInsightPoint = {
      date,
      reach: null,
      views: null,
      follows: null,
    };
    dailyByDate.set(date, created);
    return created;
  };

  for (const metricName of ["reach", "views", "follower_count"] as const) {
    const res = await queryInsightsNode({
      graphBase,
      nodeId: params.accountId,
      accessToken: params.accessToken,
      metrics: [metricName],
      extraParams: { ...windowParams, metric_type: "time_series" },
    });
    if (!res.ok) continue;
    for (const entry of res.entries) {
      if (!Array.isArray(entry.values)) continue;
      for (const rawPoint of entry.values) {
        if (!rawPoint || typeof rawPoint !== "object") continue;
        const pt = rawPoint as Record<string, unknown>;
        const endTime = typeof pt.end_time === "string" ? pt.end_time.slice(0, 10) : "";
        const val = toNumericInsightValue(pt.value);
        if (!endTime || val === null) continue;
        const row = upsertDaily(endTime);
        if (metricName === "reach") row.reach = val;
        else if (metricName === "views") row.views = val;
        else if (metricName === "follower_count") row.follows = val;
      }
    }
  }

  summary.dailySeries = Array.from(dailyByDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  return summary;
}

export async function fetchInstagramMediaInsights(params: {
  mediaId: string;
  mediaType: string;
  mediaProductType: string;
  accessToken: string;
  apiMode?: "unified" | "instagram";
}): Promise<InstagramMediaInsights> {
  const graphBase = resolveGraphBase(params.apiMode ?? "unified");
  const isReelOrVideo =
    params.mediaProductType === "REELS" || params.mediaType === "VIDEO";

  const candidateSets: string[][] = isReelOrVideo
    ? [
        [
          "views",
          "reach",
          "saved",
          "shares",
          "total_interactions",
          "ig_reels_avg_watch_time",
          "ig_reels_video_view_total_time",
        ],
        ["views", "reach", "saved", "shares", "total_interactions"],
        ["plays", "reach", "saved", "shares", "total_interactions"],
        ["reach", "saved"],
      ]
    : [
        ["views", "reach", "saved", "shares", "total_interactions"],
        ["reach", "saved", "shares", "total_interactions"],
        ["reach", "saved"],
      ];

  let lastError: string | null = null;
  for (const metrics of candidateSets) {
    const res = await queryInsightsNode({
      graphBase,
      nodeId: params.mediaId,
      accessToken: params.accessToken,
      metrics,
    });
    if (res.ok) {
      return parseMediaInsightsEntries(res.entries);
    }
    lastError = res.error;
    if (lastError && isInsightsPermissionError(lastError)) {
      return {
        views: null,
        reach: null,
        saved: null,
        shares: null,
        totalInteractions: null,
        avgWatchTimeMs: null,
        totalWatchTimeMs: null,
        error: lastError,
      };
    }
  }

  return {
    views: null,
    reach: null,
    saved: null,
    shares: null,
    totalInteractions: null,
    avgWatchTimeMs: null,
    totalWatchTimeMs: null,
    error: lastError,
  };
}

export async function enrichInstagramMediaWithInsights(params: {
  items: InstagramMediaItem[];
  accessToken: string;
  apiMode?: "unified" | "instagram";
  concurrency?: number;
}): Promise<{ items: InstagramMediaItem[]; permissionMissing: boolean; permissionError: string | null }> {
  const concurrency = Math.max(1, Math.min(8, params.concurrency ?? 6));
  const items = params.items.map((item) => ({ ...item }));
  if (items.length === 0) {
    return { items, permissionMissing: false, permissionError: null };
  }

  const firstInsights = await fetchInstagramMediaInsights({
    mediaId: items[0].id,
    mediaType: items[0].mediaType,
    mediaProductType: items[0].mediaProductType,
    accessToken: params.accessToken,
    apiMode: params.apiMode,
  });
  items[0].insights = firstInsights;

  if (firstInsights.error && isInsightsPermissionError(firstInsights.error)) {
    return {
      items,
      permissionMissing: true,
      permissionError: firstInsights.error,
    };
  }

  let cursor = 1;
  const worker = async () => {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      const item = items[idx];
      item.insights = await fetchInstagramMediaInsights({
        mediaId: item.id,
        mediaType: item.mediaType,
        mediaProductType: item.mediaProductType,
        accessToken: params.accessToken,
        apiMode: params.apiMode,
      });
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, Math.max(0, items.length - 1)) }, () => worker()),
  );

  return { items, permissionMissing: false, permissionError: null };
}

async function createMediaContainer(
  graphBase: string,
  accountId: string,
  accessToken: string,
  fields: Record<string, string>,
): Promise<string> {
  const body = new URLSearchParams({
    ...fields,
    access_token: accessToken,
  });
  const res = await fetch(
    `${graphBase}/${encodeURIComponent(accountId)}/media`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      cache: "no-store",
    },
  );
  const data = await parseMetaJson(res);
  if (!res.ok || typeof data.id !== "string") {
    throw new Error(extractMetaError(data, "No se pudo crear el contenedor en Instagram"));
  }
  return data.id;
}

async function waitForContainerReady(
  graphBase: string,
  containerId: string,
  accessToken: string,
): Promise<void> {
  const maxAttempts = 15;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const url = new URL(`${graphBase}/${encodeURIComponent(containerId)}`);
    url.searchParams.set("fields", "status_code,status");
    url.searchParams.set("access_token", accessToken);

    const res = await fetch(url.toString(), { cache: "no-store" });
    const data = await parseMetaJson(res);
    if (!res.ok) {
      throw new Error(extractMetaError(data, "No se pudo comprobar el estado del contenedor"));
    }

    const statusCode = typeof data.status_code === "string" ? data.status_code.toUpperCase() : "";
    if (statusCode === "FINISHED" || statusCode === "PUBLISHED") {
      return;
    }
    if (statusCode === "ERROR" || statusCode === "EXPIRED") {
      const detail = typeof data.status === "string" ? data.status : statusCode;
      throw new Error(`Instagram rechazó el procesamiento multimedia: ${detail}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("Tiempo de espera agotado esperando a que Instagram procese el archivo multimedia");
}

async function publishContainer(
  graphBase: string,
  accountId: string,
  accessToken: string,
  creationId: string,
): Promise<string> {
  const body = new URLSearchParams({
    creation_id: creationId,
    access_token: accessToken,
  });
  const res = await fetch(
    `${graphBase}/${encodeURIComponent(accountId)}/media_publish`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      cache: "no-store",
    },
  );
  const data = await parseMetaJson(res);
  if (!res.ok || typeof data.id !== "string") {
    throw new Error(extractMetaError(data, "No se pudo publicar el contenedor en Instagram"));
  }
  return data.id;
}

async function fetchMediaPermalink(
  graphBase: string,
  mediaId: string,
  accessToken: string,
): Promise<string | null> {
  const url = new URL(`${graphBase}/${encodeURIComponent(mediaId)}`);
  url.searchParams.set("fields", "id,permalink");
  url.searchParams.set("access_token", accessToken);

  const res = await fetch(url.toString(), { cache: "no-store" });
  const data = await parseMetaJson(res);
  if (!res.ok) {
    return null;
  }
  return typeof data.permalink === "string" ? data.permalink : null;
}

export async function publishInstagramMedia(params: {
  accountId: string;
  accessToken: string;
  apiMode?: "unified" | "instagram";
  mediaKind: "image" | "reel" | "carousel";
  caption: string;
  mediaUrls: string[];
  mediaKinds?: Array<"image" | "video">;
}): Promise<InstagramPublishResult> {
  const {
    accountId,
    accessToken,
    apiMode = "unified",
    mediaKind,
    caption,
    mediaUrls,
    mediaKinds,
  } = params;

  if (mediaUrls.length === 0) {
    throw new Error("Instagram requiere al menos una imagen o vídeo con URL accesible");
  }

  const graphBase = resolveGraphBase(apiMode);
  let creationId: string;

  if (mediaKind === "image") {
    creationId = await createMediaContainer(graphBase, accountId, accessToken, {
      image_url: mediaUrls[0],
      caption,
    });
    await waitForContainerReady(graphBase, creationId, accessToken);
  } else if (mediaKind === "reel") {
    creationId = await createMediaContainer(graphBase, accountId, accessToken, {
      media_type: "REELS",
      video_url: mediaUrls[0],
      caption,
    });
    await waitForContainerReady(graphBase, creationId, accessToken);
  } else {
    if (mediaUrls.length < 2 || mediaUrls.length > 10) {
      throw new Error("Un carrusel de Instagram debe tener entre 2 y 10 elementos");
    }
    const childIds: string[] = [];
    for (let i = 0; i < mediaUrls.length; i += 1) {
      const kind = mediaKinds?.[i] ?? "image";
      const childFields: Record<string, string> =
        kind === "video"
          ? { media_type: "VIDEO", video_url: mediaUrls[i], is_carousel_item: "true" }
          : { image_url: mediaUrls[i], is_carousel_item: "true" };
      const childId = await createMediaContainer(graphBase, accountId, accessToken, childFields);
      await waitForContainerReady(graphBase, childId, accessToken);
      childIds.push(childId);
    }
    creationId = await createMediaContainer(graphBase, accountId, accessToken, {
      media_type: "CAROUSEL",
      children: childIds.join(","),
      caption,
    });
    await waitForContainerReady(graphBase, creationId, accessToken);
  }

  const mediaId = await publishContainer(graphBase, accountId, accessToken, creationId);
  const permalink = await fetchMediaPermalink(graphBase, mediaId, accessToken);
  return { creationId, mediaId, permalink };
}

export function verifyMetaSignedRequest(
  signedRequest: string,
  appSecret: string,
): { userId: string } {
  const parts = signedRequest.split(".", 2);
  if (parts.length !== 2) {
    throw new Error("Formato de signed_request inválido");
  }
  const [encodedSig, payload] = parts;
  const sig = Buffer.from(encodedSig, "base64url");
  const expectedSig = createHmac("sha256", appSecret).update(payload).digest();

  if (sig.length !== expectedSig.length || !timingSafeEqual(sig, expectedSig)) {
    throw new Error("Firma HMAC de signed_request no válida");
  }

  const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
    user_id?: string | number;
  };
  const userId =
    typeof decoded.user_id === "string" || typeof decoded.user_id === "number"
      ? String(decoded.user_id)
      : "";
  if (!userId) {
    throw new Error("El payload de signed_request no contiene user_id");
  }
  return { userId };
}
