"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Trash2, Download, RefreshCw, Copy, Check, ExternalLink } from "lucide-react";
import { Button, PageHeader, askConfirm } from "@/components/bc";
import { download, updateWorkspace, useWorkspace } from "@/lib/local/store";
import {
  NETWORKS,
  dateKey,
  retention,
  uid,
  type HookTest,
  type Metric,
  type Network,
} from "@/lib/local/model";
import {
  buildInstagramAgentReportMarkdown,
  computeEngagementRatePct,
  formatMetricOrDash,
  formatWatchTimeMs,
  type InstagramAnalyticsPayload,
} from "@/lib/social/analytics-report";
import { Empty, ErrorMessage, Field, Modal, Notice } from "./ui";
export default function InsightsPage({
  view,
}: {
  view: "hooks" | "analytics";
}) {
  const w = useWorkspace(),
    [hook, setHook] = useState<HookTest | null>(null),
    [metric, setMetric] = useState<Metric | null>(null),
    [error, setError] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [net, setNet] = useState("all"),
    [igPayload, setIgPayload] = useState<InstagramAnalyticsPayload | null>(null),
    [igFilter, setIgFilter] = useState<"videos" | "all">("videos"),
    [igSort, setIgSort] = useState<"recent" | "views" | "reach" | "saved">("recent"),
    [igChartMetric, setIgChartMetric] = useState<"reach" | "views">("reach"),
    [copiedReport, setCopiedReport] = useState(false),
    [loadingIg, setLoadingIg] = useState(false);

  const loadIgAnalytics = useCallback(async () => {
    if (view !== "analytics") return;
    setLoadingIg(true);
    try {
      const params = new URLSearchParams({ includeInsights: "1", limit: "30" });
      if (w.selectedBrandId) params.set("brandId", w.selectedBrandId);
      if (from) params.set("since", from);
      if (to) params.set("until", to);
      const res = await fetch(`/api/social/instagram/media?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as InstagramAnalyticsPayload;
      setIgPayload({
        connectedCount: data.connectedCount ?? 0,
        permissionMissing: Boolean(data.permissionMissing),
        accounts: Array.isArray(data.accounts) ? data.accounts : [],
        dailySeries: Array.isArray(data.dailySeries) ? data.dailySeries : [],
        videosSummary: data.videosSummary,
        media: Array.isArray(data.media) ? data.media : [],
        warnings: Array.isArray(data.warnings) ? data.warnings : [],
        errors: Array.isArray(data.errors) ? data.errors : [],
      });
    } catch (err) {
      void err;
    } finally {
      setLoadingIg(false);
    }
  }, [view, w.selectedBrandId, from, to]);

  useEffect(() => {
    void loadIgAnalytics();
  }, [loadIgAnalytics]);
  const hooks = w.hooks.filter(
      (h) => !w.selectedBrandId || h.brandId === w.selectedBrandId,
    ),
    metrics = w.metrics.filter(
      (m) =>
        (!w.selectedBrandId || m.brandId === w.selectedBrandId) &&
        (!from || m.date >= from) &&
        (!to || m.date <= to) &&
        (net === "all" || m.network === net),
    );
  const save = () => {
    try {
      if (hook) {
        if (
          !hook.brandId ||
          !hook.title.trim() ||
          !hook.a.trim() ||
          !hook.b.trim()
        )
          throw new Error("Completa la marca, título y ambas variantes.");
        if (
          hook.retainedA > hook.impressionsA ||
          hook.retainedB > hook.impressionsB
        )
          throw new Error(
            "Las vistas de 3 segundos no pueden superar las impresiones.",
          );
        updateWorkspace((d) => ({
          ...d,
          hooks: [hook, ...d.hooks.filter((x) => x.id !== hook.id)],
        }));
        setHook(null);
      }
      if (metric) {
        if (!metric.brandId || !metric.date)
          throw new Error("Completa la marca y la fecha.");
        updateWorkspace((d) => ({
          ...d,
          metrics: [metric, ...d.metrics.filter((x) => x.id !== metric.id)],
        }));
        setMetric(null);
      }
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const create = () =>
    view === "hooks"
      ? setHook({
          id: uid(),
          isDemo: false,
          brandId: w.selectedBrandId || w.brands[0]?.id || "",
          title: "",
          a: "",
          b: "",
          impressionsA: 0,
          retainedA: 0,
          impressionsB: 0,
          retainedB: 0,
          notes: "",
        })
      : setMetric({
          id: uid(),
          isDemo: false,
          brandId: w.selectedBrandId || w.brands[0]?.id || "",
          date: dateKey(new Date()),
          network: "instagram",
          reach: 0,
          impressions: 0,
          likes: 0,
          comments: 0,
          saves: 0,
          followers: 0,
          source: "manual",
        });
  const sum = (k: "reach" | "impressions" | "likes" | "comments" | "saves") =>
    metrics.reduce((v, m) => v + m[k], 0);
  const dates = Array.from(new Set(metrics.map((m) => m.date)))
      .sort()
      .slice(-14),
    counts = dates.map((d) =>
      metrics
        .filter((m) => m.date === d)
        .reduce((n, m) => n + m.impressions, 0),
    ),
    max = Math.max(...counts, 1);
  const selectedBrandName =
    w.brands.find((b) => b.id === w.selectedBrandId)?.name || "Todas las marcas";
  const igAccounts = igPayload?.accounts ?? [];
  const igMedia = igPayload?.media ?? [];
  const igVideos = igMedia.filter((m) => m.isVideo);
  const igFollowersTotal = igAccounts.reduce((acc, a) => acc + (a.followersCount ?? 0), 0);
  const igMediaCountTotal = igAccounts.reduce((acc, a) => acc + (a.mediaCount ?? 0), 0);
  const sumInsight = (
    pick: (ins: NonNullable<(typeof igAccounts)[number]["insights"]>) => number | null | undefined,
  ): number | null => {
    let saw = false;
    let total = 0;
    for (const a of igAccounts) {
      if (!a.insights) continue;
      const val = pick(a.insights);
      if (typeof val === "number" && Number.isFinite(val)) {
        total += val;
        saw = true;
      }
    }
    return saw ? total : null;
  };
  const igAccountReach = sumInsight((i) => i.reach);
  const igAccountViews = sumInsight((i) => i.views);
  const igAccountInteractions = sumInsight((i) => i.totalInteractions);
  const igAccountProfileViews = sumInsight((i) => i.profileViews);
  const igDailySeries = (igPayload?.dailySeries ?? []).slice(-14);
  const igVisibleMedia = (igFilter === "videos" && igVideos.length > 0 ? igVideos : igMedia)
    .slice()
    .sort((a, b) => {
      if (igSort === "views") return (b.insights?.views ?? -1) - (a.insights?.views ?? -1);
      if (igSort === "reach") return (b.insights?.reach ?? -1) - (a.insights?.reach ?? -1);
      if (igSort === "saved") return (b.insights?.saved ?? -1) - (a.insights?.saved ?? -1);
      return (b.timestamp || "").localeCompare(a.timestamp || "");
    });
  const igChartMax = Math.max(
    ...igDailySeries.map((d) => (igChartMetric === "views" ? (d.views ?? 0) : (d.reach ?? 0))),
    1,
  );
  const exportPayload = () => {
    if (view === "hooks") {
      download(JSON.stringify(hooks, null, 2), "hooks.json");
      return;
    }
    if (igPayload && igPayload.connectedCount > 0) {
      download(
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            brandFilter: selectedBrandName,
            instagram: igPayload,
            manualMetrics: metrics,
          },
          null,
          2,
        ),
        "analitica-instagram.json",
      );
      return;
    }
    download(JSON.stringify(metrics, null, 2), "analitica.json");
  };
  const copyAgentMarkdown = async () => {
    if (!igPayload) return;
    const md = buildInstagramAgentReportMarkdown(igPayload, selectedBrandName);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 2500);
    } catch {
      download(md, "informe-instagram-agente.md");
    }
  };
  const brandField = (
    <Field label="Marca">
      <select
        className="cc-input"
        required
        value={hook?.brandId ?? metric?.brandId ?? ""}
        onChange={(e) => {
          if (hook) setHook({ ...hook, brandId: e.target.value });
          if (metric) setMetric({ ...metric, brandId: e.target.value });
        }}
      >
        <option value="">Seleccionar marca</option>
        {w.brands.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </Field>
  );
  return (
    <>
      <PageHeader
        display
        title={view === "hooks" ? "Test de hooks" : "Analítica"}
        actions={
          <>
            <Button
              leading={<Download size={16} />}
              onClick={exportPayload}
            >
              Exportar JSON
            </Button>
            {view === "analytics" && igPayload && igPayload.connectedCount > 0 && (
              <Button
                leading={<Download size={16} />}
                onClick={() =>
                  download(
                    buildInstagramAgentReportMarkdown(igPayload, selectedBrandName),
                    "informe-instagram-agente.md",
                  )
                }
              >
                Informe IA (.md)
              </Button>
            )}
            <Button
              variant="primary"
              leading={<Plus size={16} />}
              onClick={create}
            >
              {view === "hooks" ? "Nuevo test" : "Añadir métricas"}
            </Button>
          </>
        }
      />
      <Notice>
        {view === "hooks"
          ? "Compara dos aperturas con resultados introducidos manualmente. No se publican pruebas en ninguna red."
          : igPayload && igPayload.connectedCount > 0
            ? `Instagram conectado (${igAccounts.map((a) => `@${a.username}`).join(", ") || "en sincronización"}). Incluye métricas reales de cuenta y de cada vídeo, listas para exportar a otro agente.`
            : "Datos manuales. Conecta una cuenta de Instagram en Ajustes para ver sus métricas reales."}
      </Notice>
      <ErrorMessage text={error} />
      {view === "analytics" && igPayload && igPayload.connectedCount > 0 && (
        <>
          <section className="cc-panel cc-section">
            <div className="cc-between mb-4">
              <div>
                <h2>Instagram en tiempo real</h2>
                <p className="cc-muted text-sm">
                  {igAccounts.map((a) => `@${a.username}`).join(" · ") || "Cuenta conectada"}
                  {igAccounts[0]?.insights
                    ? ` · Ventana ${igAccounts[0].insights.since} → ${igAccounts[0].insights.until}`
                    : ""}
                </p>
              </div>
              <div className="cc-actions">
                <Button
                  size="sm"
                  variant="outline"
                  loading={loadingIg}
                  leading={<RefreshCw size={14} />}
                  onClick={() => void loadIgAnalytics()}
                >
                  Actualizar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  leading={copiedReport ? <Check size={14} /> : <Copy size={14} />}
                  onClick={() => void copyAgentMarkdown()}
                >
                  {copiedReport ? "Copiado para agente" : "Copiar informe IA"}
                </Button>
                <Link href="/redes/publicaciones" className="cc-btn cc-btn-secondary text-sm">
                  Ver publicaciones
                </Link>
              </div>
            </div>
            {igPayload.permissionMissing && (
              <div className="cc-notice mb-4" role="status">
                <div>
                  <p className="text-sm font-medium">
                    Esta conexión se autorizó antes de activar los permisos de estadísticas (<code>instagram_manage_insights</code>).
                  </p>
                  <p className="cc-muted text-sm mt-1">
                    Reconecta la cuenta una vez para desbloquear alcance, visualizaciones, guardados, compartidos y retención de vídeos.
                  </p>
                  <div className="mt-3">
                    <Link href="/ajustes" className="cc-btn cc-btn-primary text-sm">
                      Reconectar en Ajustes
                    </Link>
                  </div>
                </div>
              </div>
            )}
            {igPayload.errors.length > 0 && (
              <ErrorMessage text={igPayload.errors.join(" · ")} />
            )}
            {igPayload.warnings && igPayload.warnings.length > 0 && !igPayload.permissionMissing && (
              <p className="cc-muted text-xs mb-3">{igPayload.warnings.join(" · ")}</p>
            )}
            <div className="cc-metric-strip">
              {[
                ["Seguidores", formatMetricOrDash(igFollowersTotal)],
                ["Alcance (periodo)", formatMetricOrDash(igAccountReach)],
                ["Visualizaciones (periodo)", formatMetricOrDash(igAccountViews)],
                ["Interacciones totales", formatMetricOrDash(igAccountInteractions)],
              ].map(([label, val]) => (
                <div key={String(label)}>
                  <strong>{val}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <div className="cc-metric-strip">
              {[
                ["Vídeos analizados", formatMetricOrDash(igPayload.videosSummary?.count ?? igVideos.length)],
                ["Views en vídeos", formatMetricOrDash(igPayload.videosSummary?.totalViews ?? 0)],
                ["Guardados en vídeos", formatMetricOrDash(igPayload.videosSummary?.totalSaved ?? 0)],
                ["Retención media vídeos", formatWatchTimeMs(igPayload.videosSummary?.avgWatchTimeMs)],
              ].map(([label, val]) => (
                <div key={String(label)}>
                  <strong>{val}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <p className="cc-muted text-xs">
              Publicaciones totales del perfil: {formatMetricOrDash(igMediaCountTotal)}
              {igAccountProfileViews !== null ? ` · Visitas al perfil: ${formatMetricOrDash(igAccountProfileViews)}` : ""}
              {igPayload.videosSummary ? ` · Compartidos en vídeos: ${formatMetricOrDash(igPayload.videosSummary.totalShares)}` : ""}
            </p>
          </section>

          {igDailySeries.length > 0 && (
            <section className="cc-panel cc-section">
              <div className="cc-between mb-4">
                <div>
                  <h2>Evolución diaria en Instagram</h2>
                  <p className="cc-muted text-sm">
                    Últimos {igDailySeries.length} días registrados
                  </p>
                </div>
                <div className="cc-actions">
                  <Button
                    size="sm"
                    variant={igChartMetric === "reach" ? "primary" : "outline"}
                    onClick={() => setIgChartMetric("reach")}
                  >
                    Alcance
                  </Button>
                  <Button
                    size="sm"
                    variant={igChartMetric === "views" ? "primary" : "outline"}
                    onClick={() => setIgChartMetric("views")}
                  >
                    Visualizaciones
                  </Button>
                </div>
              </div>
              <div className="cc-bar-chart mt-4">
                {igDailySeries.map((day) => {
                  const val =
                    igChartMetric === "views" ? (day.views ?? 0) : (day.reach ?? 0);
                  return (
                    <div key={day.date}>
                      <span>{val.toLocaleString("es")}</span>
                      <i style={{ height: `${(val / igChartMax) * 125}px` }} />
                      <span>{day.date.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="cc-panel cc-section">
            <div className="cc-between mb-4 flex-wrap gap-3">
              <div>
                <h2>Rendimiento por vídeo y publicación</h2>
                <p className="cc-muted text-sm">
                  Datos individuales de cada vídeo/Reel y post para evaluar hooks, retención y guardados.
                </p>
              </div>
              <div className="cc-actions flex-wrap">
                <Button
                  size="sm"
                  variant={igFilter === "videos" ? "primary" : "outline"}
                  onClick={() => setIgFilter("videos")}
                >
                  Vídeos / Reels ({igVideos.length})
                </Button>
                <Button
                  size="sm"
                  variant={igFilter === "all" ? "primary" : "outline"}
                  onClick={() => setIgFilter("all")}
                >
                  Todas ({igMedia.length})
                </Button>
                <select
                  aria-label="Ordenar piezas"
                  className="cc-input"
                  style={{ width: "auto" }}
                  value={igSort}
                  onChange={(e) =>
                    setIgSort(e.target.value as "recent" | "views" | "reach" | "saved")
                  }
                >
                  <option value="recent">Más recientes</option>
                  <option value="views">Más views</option>
                  <option value="reach">Más alcance</option>
                  <option value="saved">Más guardados</option>
                </select>
              </div>
            </div>
            {igVisibleMedia.length === 0 ? (
              <p className="cc-muted text-sm">
                No hay publicaciones recientes en esta selección.
              </p>
            ) : (
              <div className="cc-table-wrap">
                <table className="cc-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Tipo</th>
                      <th>Gancho / Copy</th>
                      <th>Views</th>
                      <th>Alcance</th>
                      <th>Likes</th>
                      <th>Coment.</th>
                      <th>Guardados</th>
                      <th>Compart.</th>
                      <th>Retención</th>
                      <th>Eng %</th>
                      <th>Ver</th>
                    </tr>
                  </thead>
                  <tbody>
                    {igVisibleMedia.map((item) => {
                      const eng = computeEngagementRatePct(item);
                      const typeLabel =
                        item.mediaProductType === "REELS" ? "REEL" : item.mediaType;
                      const preview = item.caption.replace(/\s+/g, " ").trim();
                      return (
                        <tr key={item.id}>
                          <td>{item.timestamp ? item.timestamp.slice(0, 10) : "—"}</td>
                          <td>
                            <span className="cc-badge">{typeLabel}</span>
                          </td>
                          <td title={item.caption} style={{ maxWidth: 280 }}>
                            {preview ? (preview.length > 72 ? `${preview.slice(0, 72)}…` : preview) : "(sin copy)"}
                          </td>
                          <td>{formatMetricOrDash(item.insights?.views)}</td>
                          <td>{formatMetricOrDash(item.insights?.reach)}</td>
                          <td>{formatMetricOrDash(item.likeCount)}</td>
                          <td>{formatMetricOrDash(item.commentsCount)}</td>
                          <td>{formatMetricOrDash(item.insights?.saved)}</td>
                          <td>{formatMetricOrDash(item.insights?.shares)}</td>
                          <td>{formatWatchTimeMs(item.insights?.avgWatchTimeMs)}</td>
                          <td>{eng !== null ? `${eng}%` : "—"}</td>
                          <td>
                            {item.permalink ? (
                              <a
                                href={item.permalink}
                                target="_blank"
                                rel="noreferrer"
                                className="cc-btn cc-btn-ghost text-xs"
                                aria-label={`Abrir ${typeLabel} en Instagram`}
                              >
                                <ExternalLink size={14} />
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
      {view === "hooks" ? (
        <>
          {!hooks.length ? (
            <Empty title="Encuentra la apertura que funciona">
              <Button onClick={create}>Preparar test A/B</Button>
            </Empty>
          ) : (
            hooks.map((h) => {
              const a = retention(h.retainedA, h.impressionsA),
                b = retention(h.retainedB, h.impressionsB);
              return (
                <section className="cc-panel cc-section" key={h.id}>
                  <div className="cc-between">
                    <h2>{h.title}</h2>
                    <div className="cc-actions">
                      <Button onClick={() => setHook(h)}>
                        Editar test y resultados
                      </Button>
                      <Button
                        variant="ghost"
                        aria-label={`Eliminar ${h.title}`}
                        onClick={async () => {
                          if (
                            await askConfirm({
                              title: "¿Eliminar este test?",
                              danger: true,
                              confirmLabel: "Eliminar",
                            })
                          )
                            updateWorkspace((d) => ({
                              ...d,
                              hooks: d.hooks.filter((x) => x.id !== h.id),
                            }));
                        }}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                  <div className="cc-split mt-6">
                    <div>
                      <span className="cc-badge">Variante A</span>
                      <p className="mt-3 whitespace-pre-wrap">{h.a}</p>
                      <p className="cc-muted text-sm mt-4">
                        {h.impressionsA} impresiones ·{" "}
                        {a === null ? "Sin resultados" : `${a}% a 3 segundos`}
                      </p>
                    </div>
                    <div>
                      <span className="cc-badge">Variante B</span>
                      <p className="mt-3 whitespace-pre-wrap">{h.b}</p>
                      <p className="cc-muted text-sm mt-4">
                        {h.impressionsB} impresiones ·{" "}
                        {b === null ? "Sin resultados" : `${b}% a 3 segundos`}
                      </p>
                    </div>
                  </div>
                  {a !== null && b !== null && (
                    <p className="text-sm mt-6">
                      {a === b
                        ? "Las tasas registradas son iguales."
                        : `Mayor retención observada en la variante ${a > b ? "A" : "B"}.`}{" "}
                      Comparación descriptiva, sin significación estadística.
                    </p>
                  )}
                </section>
              );
            })
          )}
        </>
      ) : (
        <>
          <div className="cc-toolbar">
            <div className="cc-actions">
              <Field label="Desde">
                <input
                  type="date"
                  className="cc-input"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </Field>
              <Field label="Hasta">
                <input
                  type="date"
                  className="cc-input"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </Field>
              <Field label="Red">
                <select
                  className="cc-input"
                  value={net}
                  onChange={(e) => setNet(e.target.value)}
                >
                  <option value="all">Todas</option>
                  {NETWORKS.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
          {metrics.length ? (
            <>
              <div className="cc-metric-strip">
                {[
                  ["Impresiones", sum("impressions")],
                  ["Alcance registrado", sum("reach")],
                  [
                    "Interacciones",
                    sum("likes") + sum("comments") + sum("saves"),
                  ],
                  ["Guardados", sum("saves")],
                ].map(([l, n]) => (
                  <div key={l}>
                    <strong>{Number(n).toLocaleString("es")}</strong>
                    <span>{l}</span>
                  </div>
                ))}
              </div>
              <section className="cc-panel">
                <h2>Impresiones por día</h2>
                <div className="cc-bar-chart mt-6">
                  {dates.map((d, i) => (
                    <div key={d}>
                      <span>{counts[i]}</span>
                      <i style={{ height: `${(counts[i] / max) * 125}px` }} />
                      <span>{d.slice(5)}</span>
                    </div>
                  ))}
                </div>
              </section>
              <div className="cc-table-wrap cc-panel cc-section">
                <table className="cc-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Red</th>
                      <th>Impresiones</th>
                      <th>Seguidores</th>
                      <th>Origen</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <button onClick={() => setMetric(m)}>{m.date}</button>
                        </td>
                        <td>{m.network}</td>
                        <td>{m.impressions}</td>
                        <td>{m.followers}</td>
                        <td>Manual</td>
                        <td>
                          <Button size="sm" onClick={() => setMetric(m)}>
                            Editar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Eliminar métricas ${m.date}`}
                            onClick={async () => {
                              if (
                                await askConfirm({
                                  title: "¿Eliminar estas métricas?",
                                  danger: true,
                                  confirmLabel: "Eliminar",
                                })
                              )
                                updateWorkspace((d) => ({
                                  ...d,
                                  metrics: d.metrics.filter(
                                    (x) => x.id !== m.id,
                                  ),
                                }));
                            }}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : igPayload && igPayload.connectedCount > 0 ? (
            <section className="cc-panel cc-section">
              <div className="cc-between">
                <div>
                  <h3>Métricas manuales de otras redes</h3>
                  <p className="cc-muted text-sm">
                    Úsalo si quieres registrar resultados adicionales de TikTok, YouTube, LinkedIn o campañas offline.
                  </p>
                </div>
                <Button onClick={create}>Añadir resultados manuales</Button>
              </div>
            </section>
          ) : (
            <Empty title="Todavía no hay métricas en este periodo">
              <Button onClick={create}>Añadir resultados manuales</Button>
            </Empty>
          )}
        </>
      )}
      {(hook || metric) && (
        <Modal
          title={hook ? "Test de hooks" : "Resultados manuales"}
          onClose={() => {
            setHook(null);
            setMetric(null);
            setError("");
          }}
        >
          <form
            className="cc-form"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            {brandField}
            {hook ? (
              <>
                <Field label="Título del test">
                  <input
                    required
                    className="cc-input"
                    value={hook.title}
                    onChange={(e) =>
                      setHook({ ...hook, title: e.target.value })
                    }
                  />
                </Field>
                <div className="cc-form-grid">
                  <Field label="Hook A">
                    <textarea
                      required
                      className="cc-input"
                      value={hook.a}
                      onChange={(e) => setHook({ ...hook, a: e.target.value })}
                    />
                  </Field>
                  <Field label="Hook B">
                    <textarea
                      required
                      className="cc-input"
                      value={hook.b}
                      onChange={(e) => setHook({ ...hook, b: e.target.value })}
                    />
                  </Field>
                </div>
                <div className="cc-form-grid">
                  {(
                    [
                      "impressionsA",
                      "retainedA",
                      "impressionsB",
                      "retainedB",
                    ] as const
                  ).map((key, i) => (
                    <Field
                      key={key}
                      label={
                        [
                          "Impresiones A",
                          "Vistas de 3 segundos A",
                          "Impresiones B",
                          "Vistas de 3 segundos B",
                        ][i]
                      }
                    >
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        className="cc-input"
                        value={hook[key]}
                        onChange={(e) =>
                          setHook({ ...hook, [key]: Number(e.target.value) })
                        }
                      />
                    </Field>
                  ))}
                </div>
                <Field label="Conclusiones">
                  <textarea
                    className="cc-input"
                    value={hook.notes}
                    onChange={(e) =>
                      setHook({ ...hook, notes: e.target.value })
                    }
                  />
                </Field>
              </>
            ) : metric ? (
              <>
                <div className="cc-form-grid">
                  <Field label="Fecha">
                    <input
                      type="date"
                      required
                      className="cc-input"
                      value={metric.date}
                      onChange={(e) =>
                        setMetric({ ...metric, date: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Red">
                    <select
                      className="cc-input"
                      value={metric.network}
                      onChange={(e) =>
                        setMetric({
                          ...metric,
                          network: e.target.value as Network,
                        })
                      }
                    >
                      {NETWORKS.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </Field>
                  {(
                    [
                      "reach",
                      "impressions",
                      "likes",
                      "comments",
                      "saves",
                      "followers",
                    ] as const
                  ).map((k, i) => (
                    <Field
                      key={k}
                      label={
                        [
                          "Alcance",
                          "Impresiones",
                          "Me gusta",
                          "Comentarios",
                          "Guardados",
                          "Seguidores (total)",
                        ][i]
                      }
                    >
                      <input
                        type="number"
                        required
                        min="0"
                        step="1"
                        className="cc-input"
                        value={metric[k]}
                        onChange={(e) =>
                          setMetric({ ...metric, [k]: Number(e.target.value) })
                        }
                      />
                    </Field>
                  ))}
                </div>
              </>
            ) : null}
            <ErrorMessage text={error} />
            <Button variant="primary" type="submit" disabled={!w.brands.length}>
              Guardar resultados
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
