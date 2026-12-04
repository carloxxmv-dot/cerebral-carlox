import { createHmac, timingSafeEqual } from "node:crypto";

export const INSTAGRAM_GRAPH_VERSION = "v26.0";

export const INSTAGRAM_SCOPES = [
  "instagram_business_basic",
  "instagram_business_content_publish",
] as const;

export interface InstagramAppConfig {
  configured: boolean;
  appId: string;
  appSecret: string;
  redirectUri: string;
}

export interface InstagramProfile {
  accountId: string;
  username: string;
  accountType: string;
  name: string;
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
  const explicitRedirect = process.env.INSTAGRAM_REDIRECT_URI?.trim() ?? "";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? requestOrigin ?? "";
  const redirectUri = explicitRedirect
    ? explicitRedirect
    : siteUrl
      ? `${normalizeOrigin(siteUrl)}/api/social/instagram/callback`
      : "";

  return {
    configured: Boolean(appId && appSecret && redirectUri),
    appId,
    appSecret,
    redirectUri,
  };
}

export function buildInstagramAuthorizeUrl(params: {
  appId: string;
  redirectUri: string;
  state: string;
}): string {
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

async function createMediaContainer(
  accountId: string,
  accessToken: string,
  fields: Record<string, string>,
): Promise<string> {
  const body = new URLSearchParams({
    ...fields,
    access_token: accessToken,
  });
  const res = await fetch(
    `https://graph.instagram.com/${INSTAGRAM_GRAPH_VERSION}/${encodeURIComponent(accountId)}/media`,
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

async function waitForContainerReady(containerId: string, accessToken: string): Promise<void> {
  const maxAttempts = 15;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const url = new URL(`https://graph.instagram.com/${INSTAGRAM_GRAPH_VERSION}/${encodeURIComponent(containerId)}`);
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
  accountId: string,
  accessToken: string,
  creationId: string,
): Promise<string> {
  const body = new URLSearchParams({
    creation_id: creationId,
    access_token: accessToken,
  });
  const res = await fetch(
    `https://graph.instagram.com/${INSTAGRAM_GRAPH_VERSION}/${encodeURIComponent(accountId)}/media_publish`,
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

async function fetchMediaPermalink(mediaId: string, accessToken: string): Promise<string | null> {
  const url = new URL(`https://graph.instagram.com/${INSTAGRAM_GRAPH_VERSION}/${encodeURIComponent(mediaId)}`);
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
  mediaKind: "image" | "reel" | "carousel";
  caption: string;
  mediaUrls: string[];
  mediaKinds?: Array<"image" | "video">;
}): Promise<InstagramPublishResult> {
  const { accountId, accessToken, mediaKind, caption, mediaUrls, mediaKinds } = params;

  if (mediaUrls.length === 0) {
    throw new Error("Instagram requiere al menos una imagen o vídeo con URL accesible");
  }

  let creationId: string;

  if (mediaKind === "image") {
    creationId = await createMediaContainer(accountId, accessToken, {
      image_url: mediaUrls[0],
      caption,
    });
    await waitForContainerReady(creationId, accessToken);
  } else if (mediaKind === "reel") {
    creationId = await createMediaContainer(accountId, accessToken, {
      media_type: "REELS",
      video_url: mediaUrls[0],
      caption,
    });
    await waitForContainerReady(creationId, accessToken);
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
      const childId = await createMediaContainer(accountId, accessToken, childFields);
      await waitForContainerReady(childId, accessToken);
      childIds.push(childId);
    }
    creationId = await createMediaContainer(accountId, accessToken, {
      media_type: "CAROUSEL",
      children: childIds.join(","),
      caption,
    });
    await waitForContainerReady(creationId, accessToken);
  }

  const mediaId = await publishContainer(accountId, accessToken, creationId);
  const permalink = await fetchMediaPermalink(mediaId, accessToken);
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
