import type {
  InstagramAccountDetails,
  InstagramAccountInsights,
  InstagramDailyInsightPoint,
  InstagramMediaItem,
} from "./instagram";

export interface InstagramAccountAnalyticsEntry extends InstagramAccountDetails {
  brandId: string;
  brandName?: string;
  connectionId: string;
  insights?: InstagramAccountInsights;
}

export interface InstagramMediaAnalyticsItem extends InstagramMediaItem {
  brandId: string;
  brandName?: string;
  accountId: string;
  accountUsername: string;
  isVideo: boolean;
}

export interface InstagramVideosSummary {
  count: number;
  totalViews: number;
  totalReach: number;
  totalLikes: number;
  totalComments: number;
  totalSaved: number;
  totalShares: number;
  avgWatchTimeMs: number | null;
}

export interface InstagramAnalyticsPayload {
  connectedCount: number;
  permissionMissing?: boolean;
  accounts: InstagramAccountAnalyticsEntry[];
  dailySeries: InstagramDailyInsightPoint[];
  videosSummary?: InstagramVideosSummary;
  media: InstagramMediaAnalyticsItem[];
  warnings?: string[];
  errors: string[];
}

export function formatWatchTimeMs(ms: number | null | undefined): string {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return "—";
  const secs = ms / 1000;
  return `${secs.toFixed(1).replace(".", ",")} s`;
}

export function computeEngagementRatePct(item: InstagramMediaAnalyticsItem): number | null {
  const reach = item.insights?.reach ?? null;
  if (!reach || reach <= 0) return null;
  const total =
    item.insights?.totalInteractions ??
    (item.likeCount ?? 0) +
      (item.commentsCount ?? 0) +
      (item.insights?.saved ?? 0) +
      (item.insights?.shares ?? 0);
  return Math.round((total / reach) * 1000) / 10;
}

export function formatMetricOrDash(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("es")
    : "—";
}

export function buildInstagramAgentReportMarkdown(
  payload: InstagramAnalyticsPayload,
  brandLabel?: string,
): string {
  const lines: string[] = [];
  const label = brandLabel || "Todas las marcas conectadas";
  lines.push(`# Informe de analítica Instagram (${label})`);
  lines.push(`Generado: ${new Date().toISOString()}`);
  lines.push("");

  if (payload.permissionMissing) {
    lines.push(
      "> AVISO: El token actual no tiene permiso `instagram_manage_insights`. Reconectar en Ajustes → Conexiones para desbloquear alcance, views y retención.",
    );
    lines.push("");
  }

  lines.push("## 1. Resumen por cuenta");
  for (const acc of payload.accounts) {
    const ins = acc.insights;
    lines.push(`### @${acc.username} (${acc.brandName || acc.name || acc.brandId})`);
    lines.push(`- Seguidores actuales: ${formatMetricOrDash(acc.followersCount)}`);
    lines.push(`- Publicaciones totales: ${formatMetricOrDash(acc.mediaCount)}`);
    if (ins) {
      lines.push(`- Ventana insights: ${ins.since} a ${ins.until}`);
      lines.push(`- Alcance: ${formatMetricOrDash(ins.reach)}`);
      lines.push(`- Visualizaciones: ${formatMetricOrDash(ins.views)}`);
      lines.push(`- Interacciones totales: ${formatMetricOrDash(ins.totalInteractions)}`);
      lines.push(`- Cuentas alcanzadas con interacción: ${formatMetricOrDash(ins.accountsEngaged)}`);
      lines.push(`- Visitas al perfil: ${formatMetricOrDash(ins.profileViews)}`);
      lines.push(`- Clics en enlace de perfil: ${formatMetricOrDash(ins.profileLinksTaps)}`);
    }
    lines.push("");
  }

  const videos = payload.media.filter((m) => m.isVideo);
  if (payload.videosSummary) {
    const vs = payload.videosSummary;
    lines.push("## 2. Resumen de vídeos y Reels recientes");
    lines.push(`- Vídeos analizados: ${vs.count}`);
    lines.push(`- Visualizaciones acumuladas: ${vs.totalViews.toLocaleString("es")}`);
    lines.push(`- Alcance acumulado: ${vs.totalReach.toLocaleString("es")}`);
    lines.push(`- Me gusta: ${vs.totalLikes.toLocaleString("es")}`);
    lines.push(`- Comentarios: ${vs.totalComments.toLocaleString("es")}`);
    lines.push(`- Guardados: ${vs.totalSaved.toLocaleString("es")}`);
    lines.push(`- Compartidos: ${vs.totalShares.toLocaleString("es")}`);
    lines.push(`- Tiempo medio de retención: ${formatWatchTimeMs(vs.avgWatchTimeMs)}`);
    lines.push("");
  }

  if (payload.dailySeries.length > 0) {
    lines.push("## 3. Evolución diaria de la cuenta");
    lines.push("| Fecha | Alcance | Visualizaciones |");
    lines.push("| --- | ---: | ---: |");
    for (const day of payload.dailySeries) {
      lines.push(
        `| ${day.date} | ${formatMetricOrDash(day.reach)} | ${formatMetricOrDash(day.views)} |`,
      );
    }
    lines.push("");
  }

  lines.push("## 4. Desglose de vídeos y publicaciones (para análisis de hooks y rendimiento)");
  const ordered = videos.length > 0 ? videos : payload.media;
  for (const item of ordered) {
    const ins = item.insights;
    const eng = computeEngagementRatePct(item);
    const kind = item.mediaProductType === "REELS" ? "REEL" : item.mediaType;
    const date = item.timestamp ? item.timestamp.slice(0, 10) : "—";
    lines.push(`### [${date}] @${item.accountUsername} · ${kind} (${item.id})`);
    lines.push(
      `- Views: ${formatMetricOrDash(ins?.views)} | Alcance: ${formatMetricOrDash(ins?.reach)} | Likes: ${formatMetricOrDash(item.likeCount)} | Comentarios: ${formatMetricOrDash(item.commentsCount)} | Guardados: ${formatMetricOrDash(ins?.saved)} | Compartidos: ${formatMetricOrDash(ins?.shares)} | Retención media: ${formatWatchTimeMs(ins?.avgWatchTimeMs)} | Eng %: ${eng !== null ? `${eng}%` : "—"}`,
    );
    if (item.permalink) lines.push(`- URL: ${item.permalink}`);
    lines.push("- Copy / Hook completo:");
    lines.push("```text");
    lines.push(item.caption || "(sin texto)");
    lines.push("```");
    lines.push("");
  }

  return lines.join("\n");
}
