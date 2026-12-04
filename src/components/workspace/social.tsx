"use client";
import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Copy,
  Trash2,
  Download,
  Image as ImageIcon,
  Heart,
  MessageCircle,
  Bookmark,
  GripVertical,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { Button, PageHeader, askConfirm } from "@/components/bc";
import {
  NETWORKS,
  calendarDays,
  dateKey,
  uid,
  validatePost,
  type Post,
  type Network,
} from "@/lib/local/model";
import { download, updateWorkspace, useWorkspace } from "@/lib/local/store";
import { readLocal, saveMedia, type LocalMedia } from "@/lib/local/media";
import {
  localDateTimeToUtcIso,
  resolveInstagramMediaKind,
} from "@/lib/social/schedule";
import { useBrandClock } from "./use-brand-clock";
import { WeekView } from "./calendar-week";
import { calendarEntry } from "./calendar-adapter";
import { BatchComposer } from "./batch";
import { Empty, ErrorMessage, Field, Modal, Notice } from "./ui";
export const STATUS = {
  draft: "Borrador",
  planned: "Planificado local",
  manualPublished: "Publicado manual",
};
export const FORMAT = {
  post: "Post",
  reel: "Reel",
  story: "Historia",
  carousel: "Carrusel",
  video: "Vídeo",
  pin: "Pin",
};
export function Media({
  id,
  className = "cc-media-preview",
}: {
  id?: string;
  className?: string;
}) {
  const [data, setData] = useState<{ url: string; type: string } | null>(null);
  useEffect(() => {
    let active = true,
      url = "";
    setData(null);
    if (id)
      void readLocal<LocalMedia>("files", id).then((f) => {
        if (f && active) {
          url = URL.createObjectURL(f.blob);
          setData({ url, type: f.type });
        }
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  if (!data)
    return (
      <span className={className}>
        <ImageIcon size={24} />
      </span>
    );
  return data.type.startsWith("video/") ? (
    <video src={data.url} className={className} muted playsInline controls />
  ) : (
    <Image
      unoptimized
      width={1080}
      height={1350}
      src={data.url}
      className={className}
      alt="Archivo de la publicación"
    />
  );
}
export function PostComposer({
  post,
  day,
  mediaIds,
  onClose,
  onSaved,
}: {
  post?: Post;
  day?: string;
  mediaIds?: string[];
  onClose: () => void;
  onSaved?: () => void;
}) {
  const w = useWorkspace();
  const [draft, setDraft] = useState<Post>(
    () =>
      post ?? {
        id: uid(),
        isDemo: false,
        brandId: w.selectedBrandId || w.brands[0]?.id || "",
        title: "",
        caption: "",
        network: "instagram",
        format: mediaIds ? "story" : "post",
        status: "draft",
        scheduledAt: day ? (day.includes("T") ? day : `${day}T12:00`) : "",
        mediaIds: mediaIds ?? [],
        publishedUrl: "",
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
  );
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [publishing, setPublishing] = useState(false),
    [igConnections, setIgConnections] = useState<
      Array<{ id: string; brand_id: string; account_username: string; status: string }>
    >([]);
  const brand = w.brands.find((b) => b.id === draft.brandId);
  const activeIg = igConnections.find(
    (c) => c.brand_id === draft.brandId && c.status === "active",
  );

  useEffect(() => {
    let active = true;
    void fetch("/api/social/connections", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { connections?: typeof igConnections } | null) => {
        if (active && Array.isArray(data?.connections)) {
          setIgConnections(data.connections);
        }
      })
      .catch((err) => {
        void err;
      });
    return () => {
      active = false;
    };
  }, []);

  const publishNowToInstagram = async () => {
    if (!activeIg) return;
    if (!draft.mediaIds.length) {
      setError("Adjunta al menos una imagen o vídeo antes de publicar en Instagram.");
      return;
    }
    const confirmed = await askConfirm({
      title: `¿Publicar en @${activeIg.account_username}?`,
      message: "Se enviará inmediatamente esta publicación real a la cuenta profesional de Instagram vinculada.",
      confirmLabel: "Publicar ahora",
    });
    if (!confirmed) return;

    setError("");
    setPublishing(true);
    try {
      const mediaKind = resolveInstagramMediaKind(draft.format, draft.mediaIds.length);
      const res = await fetch("/api/social/instagram/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: activeIg.id,
          brandId: draft.brandId,
          postId: draft.id,
          mediaKind,
          caption: draft.caption,
          mediaAssetIds: draft.mediaIds,
          idempotencyKey: `${draft.id}-${draft.updatedAt || draft.createdAt}`,
        }),
      });
      const result = (await res.json()) as {
        error?: string;
        permalink?: string | null;
      };
      if (!res.ok) {
        throw new Error(result.error || "No se pudo publicar en Instagram.");
      }
      const nextPost: Post = {
        ...draft,
        status: "manualPublished",
        publishedUrl: result.permalink || draft.publishedUrl,
        updatedAt: new Date().toISOString(),
      };
      updateWorkspace((d) => ({
        ...d,
        posts: [nextPost, ...d.posts.filter((p) => p.id !== draft.id)],
      }));
      onSaved?.();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPublishing(false);
    }
  };

  const scheduleOnInstagram = async () => {
    if (!activeIg) return;
    if (!draft.mediaIds.length) {
      setError("Adjunta al menos una imagen o vídeo antes de programar en Instagram.");
      return;
    }
    if (!draft.scheduledAt) {
      setError("Selecciona fecha y hora para programar la publicación.");
      return;
    }
    const issue = validatePost({ ...draft, status: "planned" });
    if (issue) {
      setError(issue);
      return;
    }
    setError("");
    setPublishing(true);
    try {
      const scheduledFor = localDateTimeToUtcIso(
        draft.scheduledAt.slice(0, 16),
        brand?.timezone || "Europe/Madrid",
      );
      if (new Date(scheduledFor).getTime() <= Date.now()) {
        throw new Error("Para programar automáticamente elige una fecha y hora futura.");
      }
      const mediaKind = resolveInstagramMediaKind(draft.format, draft.mediaIds.length);
      const res = await fetch("/api/social/instagram/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: activeIg.id,
          brandId: draft.brandId,
          postId: draft.id,
          mediaKind,
          caption: draft.caption,
          mediaAssetIds: draft.mediaIds,
          scheduledFor,
          idempotencyKey: `sched-${draft.id}-${scheduledFor}`,
        }),
      });
      const result = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(result.error || "No se pudo programar la publicación.");
      }
      const nextPost: Post = {
        ...draft,
        status: "planned",
        updatedAt: new Date().toISOString(),
      };
      updateWorkspace((d) => ({
        ...d,
        posts: [nextPost, ...d.posts.filter((p) => p.id !== draft.id)],
      }));
      onSaved?.();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPublishing(false);
    }
  };
  const change = <K extends keyof Post>(key: K, value: Post[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const save = () => {
    const issue = validatePost(draft);
    if (issue) {
      setError(issue);
      return;
    }
    try {
      updateWorkspace((d) => ({
        ...d,
        posts: [
          { ...draft, updatedAt: new Date().toISOString() },
          ...d.posts.filter((p) => p.id !== draft.id),
        ],
      }));
      onSaved?.();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal
      title={post ? "Editar publicación" : "Nueva publicación"}
      onClose={onClose}
      wide
    >
      {draft.network === "instagram" && activeIg ? (
        <Notice>
          Instagram conectado para {brand?.name || "esta marca"} (@{activeIg.account_username}).
        </Notice>
      ) : (
        <Notice>
          Planificación local.{" "}
          <Link href="/ajustes" onClick={onClose} className="underline">
            Conecta Instagram en Ajustes
          </Link>{" "}
          para publicar directamente.
        </Notice>
      )}
      <div className="cc-composer-grid">
        <form
          className="cc-form"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="cc-form-grid">
            <Field label="Marca">
              <select
                required
                className="cc-input"
                value={draft.brandId}
                onChange={(e) => change("brandId", e.target.value)}
              >
                <option value="">Seleccionar marca</option>
                {w.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Red">
              <select
                className="cc-input"
                value={draft.network}
                onChange={(e) => change("network", e.target.value as Network)}
              >
                {NETWORKS.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Título interno">
            <input
              autoFocus
              required
              className="cc-input"
              value={draft.title}
              onChange={(e) => change("title", e.target.value)}
              maxLength={180}
            />
          </Field>
          <Field label="Texto de la publicación">
            <textarea
              className="cc-input"
              value={draft.caption}
              onChange={(e) => change("caption", e.target.value)}
              maxLength={20000}
            />
          </Field>
          <div className="cc-form-grid">
            <Field label="Formato">
              <select
                className="cc-input"
                value={draft.format}
                onChange={(e) =>
                  change("format", e.target.value as Post["format"])
                }
              >
                {Object.entries(FORMAT).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Estado">
              <select
                className="cc-input"
                value={draft.status}
                onChange={(e) =>
                  change("status", e.target.value as Post["status"])
                }
              >
                {Object.entries(STATUS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label={`Fecha y hora${brand ? " · " + brand.timezone : ""}`}>
            <input
              className="cc-input"
              type="datetime-local"
              value={draft.scheduledAt.slice(0, 16)}
              onChange={(e) => change("scheduledAt", e.target.value)}
              required={draft.status === "planned"}
            />
          </Field>
          {draft.status === "manualPublished" && (
            <Field label="URL de la publicación real">
              <input
                className="cc-input"
                type="url"
                required
                value={draft.publishedUrl}
                onChange={(e) => change("publishedUrl", e.target.value)}
              />
            </Field>
          )}
          <Field label="Etiquetas separadas por comas">
            <input
              className="cc-input"
              value={draft.tags.join(", ")}
              onChange={(e) =>
                change(
                  "tags",
                  e.target.value.split(",").map((x) => x.trim()),
                )
              }
            />
          </Field>
          <Field label="Imágenes o vídeos">
            <input
              className="cc-input"
              type="file"
              accept="image/*,video/*"
              multiple
              disabled={busy}
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                setBusy(true);
                try {
                  const ids = [];
                  for (const f of files) ids.push(await saveMedia(f));
                  change("mediaIds", [...draft.mediaIds, ...ids]);
                } catch (ex) {
                  setError((ex as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </Field>
          <div className="cc-row">
            {draft.mediaIds.map((id) => (
              <div key={id}>
                <Media id={id} />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    change(
                      "mediaIds",
                      draft.mediaIds.filter((x) => x !== id),
                    )
                  }
                  type="button"
                >
                  Quitar
                </Button>
              </div>
            ))}
          </div>
          <ErrorMessage text={error} />
          <div className="cc-actions">
            <Button
              variant="primary"
              type="submit"
              disabled={busy || publishing || !w.brands.length}
            >
              {busy ? "Guardando archivos…" : "Guardar publicación"}
            </Button>
            {draft.network === "instagram" && activeIg && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  loading={publishing}
                  disabled={busy || publishing || draft.mediaIds.length === 0}
                  onClick={() => void publishNowToInstagram()}
                >
                  Publicar en Instagram
                </Button>
                {draft.scheduledAt && (
                  <Button
                    type="button"
                    variant="outline"
                    loading={publishing}
                    disabled={busy || publishing || draft.mediaIds.length === 0}
                    onClick={() => void scheduleOnInstagram()}
                  >
                    Programar en Instagram
                  </Button>
                )}
              </>
            )}
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
          </div>
          {!w.brands.length && (
            <Link href="/ajustes" onClick={onClose}>
              Añadir tu primera marca
            </Link>
          )}
        </form>
        <aside className="cc-preview-phone" aria-label="Vista previa del post">
          <header>
            <strong>{brand?.handle || brand?.name || "Tu marca"}</strong>
          </header>
          <div className="cc-preview-media">
            <Media id={draft.mediaIds[0]} className="" />
          </div>
          <div className="cc-row" style={{ padding: "12px 16px 0" }}>
            <Heart size={20} />
            <MessageCircle size={20} />
            <Bookmark size={20} />
          </div>
          <p>{draft.caption || "El texto de tu publicación aparecerá aquí."}</p>
        </aside>
      </div>
    </Modal>
  );
}
export default function SocialPage({
  view,
}: {
  view: "calendar" | "posts" | "feed";
}) {
  const w = useWorkspace(),
    [date, setDate] = useState<Date | null>(null),
    [mode, setMode] = useState<"month" | "week" | "list">("month"),
    [editing, setEditing] = useState<Post | null>(null),
    [creating, setCreating] = useState(false),
    [batch, setBatch] = useState(false),
    [day, setDay] = useState(""),
    [query, setQuery] = useState(""),
    [network, setNetwork] = useState("all"),
    [status, setStatus] = useState("all"),
    [error, setError] = useState(""),
    [igFeed, setIgFeed] = useState<{
      connectedCount: number;
      accounts: Array<{
        id: string;
        username: string;
        name: string;
        followersCount: number | null;
        mediaCount: number | null;
      }>;
      media: Array<{
        id: string;
        caption: string;
        mediaType: string;
        mediaUrl: string | null;
        thumbnailUrl: string | null;
        permalink: string | null;
        timestamp: string;
        likeCount: number | null;
        commentsCount: number | null;
        accountUsername: string;
      }>;
      errors: string[];
    }>({ connectedCount: 0, accounts: [], media: [], errors: [] }),
    [loadingIg, setLoadingIg] = useState(false),
    [jobs, setJobs] = useState<
      Array<{
        id: string;
        brand_id: string;
        post_id: string | null;
        media_kind: string;
        status: string;
        scheduled_for: string | null;
        remote_permalink: string | null;
        last_error: string | null;
        published_at: string | null;
        created_at: string;
      }>
    >([]),
    [runningDue, setRunningDue] = useState(false);

  const loadInstagramMedia = useCallback(async () => {
    setLoadingIg(true);
    try {
      const qs = w.selectedBrandId
        ? `?brandId=${encodeURIComponent(w.selectedBrandId)}`
        : "";
      const [mediaRes, connRes] = await Promise.all([
        fetch(`/api/social/instagram/media${qs}`, { cache: "no-store" }),
        fetch("/api/social/connections", { cache: "no-store" }),
      ]);
      if (mediaRes.ok) {
        const data = (await mediaRes.json()) as typeof igFeed;
        setIgFeed({
          connectedCount: data.connectedCount ?? 0,
          accounts: Array.isArray(data.accounts) ? data.accounts : [],
          media: Array.isArray(data.media) ? data.media : [],
          errors: Array.isArray(data.errors) ? data.errors : [],
        });
      }
      if (connRes.ok) {
        const connData = (await connRes.json()) as { recentJobs?: typeof jobs };
        const allJobs = Array.isArray(connData.recentJobs) ? connData.recentJobs : [];
        setJobs(
          w.selectedBrandId
            ? allJobs.filter((j) => j.brand_id === w.selectedBrandId)
            : allJobs,
        );
      }
    } catch (err) {
      void err;
    } finally {
      setLoadingIg(false);
    }
  }, [w.selectedBrandId]);

  const runDueJobs = async () => {
    setRunningDue(true);
    setError("");
    try {
      const res = await fetch("/api/social/instagram/publish-due", { method: "POST" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "No se pudo ejecutar la cola vencida.");
      }
      await loadInstagramMedia();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunningDue(false);
    }
  };

  const cancelScheduledJob = async (jobId: string) => {
    try {
      const res = await fetch(
        `/api/social/instagram/schedule?jobId=${encodeURIComponent(jobId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("No se pudo cancelar la programación.");
      await loadInstagramMedia();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    void loadInstagramMedia();
  }, [loadInstagramMedia]);
  const clock = useBrandClock(
    w.brands.find((b) => b.id === w.selectedBrandId)?.timezone,
  );
  const currentDay = clock?.date;
  useEffect(() => {
    if (currentDay)
      setDate((previous) => previous ?? new Date(`${currentDay}T12:00:00`));
  }, [currentDay]);
  if (!date)
    return (
      <p className="cc-muted" role="status">
        Cargando calendario local…
      </p>
    );
  const posts = w.posts.filter(
    (p) =>
      (!w.selectedBrandId || p.brandId === w.selectedBrandId) &&
      (network === "all" || p.network === network) &&
      (status === "all" || p.status === status) &&
      `${p.title} ${p.caption} ${p.tags.join(" ")}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const moveFeed = (from: string, to: string) => {
    try {
      updateWorkspace((d) => {
        const all = [...d.posts],
          a = all.findIndex((x) => x.id === from),
          b = all.findIndex((x) => x.id === to);
        if (a < 0 || b < 0) return d;
        const [item] = all.splice(a, 1);
        all.splice(b, 0, item);
        return { ...d, posts: all };
      });
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const open = (d = "") => {
    setDay(d);
    setCreating(true);
  };
  const remove = async (p: Post) => {
    if (
      await askConfirm({
        title: "¿Eliminar publicación?",
        message: p.title,
        danger: true,
        confirmLabel: "Eliminar",
      })
    ) {
      try {
        updateWorkspace((d) => ({
          ...d,
          posts: d.posts.filter((x) => x.id !== p.id),
        }));
      } catch (e) {
        setError((e as Error).message);
      }
    }
  };
  const duplicate = (p: Post) => {
    try {
      updateWorkspace((d) => ({
        ...d,
        posts: [
          {
            ...p,
            id: uid(),
            isDemo: false,
            title: p.title + " (copia)",
            status: "draft",
            publishedUrl: "",
            createdAt: new Date().toISOString(),
          },
          ...d.posts,
        ],
      }));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const changeDate = (amount: number) =>
    setDate((d) =>
      !d
        ? d
        : mode === "week"
          ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + amount * 7)
          : new Date(d.getFullYear(), d.getMonth() + amount, 1),
    );
  const days = calendarDays(date, mode === "week" ? "week" : "month");
  const table = (
    <div className="cc-table-wrap cc-panel">
      <table className="cc-table">
        <thead>
          <tr>
            <th>Publicación</th>
            <th>Red</th>
            <th>Fecha</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {[...posts]
            .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
            .map((p) => (
              <tr key={p.id}>
                <td>
                  <button className="text-left" onClick={() => setEditing(p)}>
                    {p.title}
                  </button>
                  <small className="block cc-muted">
                    {w.brands.find((b) => b.id === p.brandId)?.name}
                  </small>
                </td>
                <td>
                  {p.network}
                  <small className="block cc-muted">{FORMAT[p.format]}</small>
                </td>
                <td>
                  {p.scheduledAt
                    ? p.scheduledAt.replace("T", " · ")
                    : "Sin fecha"}
                </td>
                <td>
                  <span className={`cc-badge ${p.status}`}>
                    {STATUS[p.status]}
                  </span>
                </td>
                <td>
                  <div className="cc-actions">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Duplicar ${p.title}`}
                      onClick={() => duplicate(p)}
                    >
                      <Copy size={16} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Eliminar ${p.title}`}
                      onClick={() => void remove(p)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      {!posts.length && (
        <Empty title="No hay publicaciones con estos filtros">
          <Button onClick={() => open()}>Crear publicación</Button>
        </Empty>
      )}
    </div>
  );
  return (
    <>
      <PageHeader
        display
        title={
          view === "calendar"
            ? "Calendario"
            : view === "feed"
              ? "Feed"
              : "Publicaciones"
        }
        actions={
          <>
            <Button
              variant="ghost"
              leading={<Download size={16} />}
              onClick={() =>
                download(JSON.stringify(posts, null, 2), "publicaciones.json")
              }
            >
              Exportar
            </Button>
            <Button onClick={() => setBatch(true)}>Programar en lote</Button>
            <Button
              variant="primary"
              leading={<Plus size={16} />}
              onClick={() => open()}
            >
              Nueva publicación
            </Button>
          </>
        }
      />
      <div className="cc-toolbar">
        <div className="cc-actions">
          <input
            className="cc-input"
            style={{ width: 200 }}
            aria-label="Buscar publicaciones"
            placeholder="Buscar publicación"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="cc-input"
            style={{ width: "auto" }}
            aria-label="Filtrar por red"
            value={network}
            onChange={(e) => setNetwork(e.target.value)}
          >
            <option value="all">Todas las redes</option>
            {NETWORKS.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <select
            className="cc-input"
            style={{ width: "auto" }}
            aria-label="Filtrar por estado"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">Todos los estados</option>
            {Object.entries(STATUS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <span className="cc-muted text-sm">{posts.length} publicaciones</span>
      </div>
      <ErrorMessage text={error} />
      {view === "calendar" && (
        <>
          <div className="cc-toolbar">
            <div className="cc-actions">
              <Button
                variant="ghost"
                aria-label="Periodo anterior"
                onClick={() => changeDate(-1)}
              >
                <ChevronLeft size={18} />
              </Button>
              <h2 className="text-xl capitalize">
                {date.toLocaleDateString("es", {
                  month: "long",
                  year: "numeric",
                })}
              </h2>
              <Button
                variant="ghost"
                aria-label="Periodo siguiente"
                onClick={() => changeDate(1)}
              >
                <ChevronRight size={18} />
              </Button>
              <Button
                onClick={() => setDate(new Date(`${currentDay}T12:00:00`))}
              >
                Hoy
              </Button>
            </div>
            <div className="cc-tabs" aria-label="Vista de calendario">
              {(["month", "week", "list"] as const).map((m, i) => (
                <button
                  className={mode === m ? "active" : ""}
                  key={m}
                  onClick={() => setMode(m)}
                >
                  {["Mes", "Semana", "Lista"][i]}
                </button>
              ))}
            </div>
          </div>
          {mode === "list" ? (
            table
          ) : mode === "week" ? (
            <WeekView
              days={days.map(dateKey)}
              entries={posts.filter((p) => p.scheduledAt).map(calendarEntry)}
              best={null}
              showBest={false}
              showBusiness={!w.selectedBrandId}
              onOpen={(e) =>
                setEditing(posts.find((p) => p.id === e.postId) ?? null)
              }
              onCreate={(d, h) => open(`${d}T${String(h).padStart(2, "0")}:00`)}
            />
          ) : (
            <div className="cc-calendar">
              <div className="cc-calendar-head">
                {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="cc-calendar-grid">
                {days.map((d) => {
                  const key = dateKey(d);
                  return (
                    <div
                      key={key}
                      className={`cc-day ${d.getMonth() !== date.getMonth() ? "outside" : ""} ${key === currentDay ? "today" : ""}`}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const id = e.dataTransfer.getData("text/post-id");
                        if (!id) return;
                        try {
                          updateWorkspace((s) => ({
                            ...s,
                            posts: s.posts.map((p) =>
                              p.id === id
                                ? {
                                    ...p,
                                    scheduledAt: `${key}T${p.scheduledAt.slice(11, 16) || "12:00"}`,
                                    status:
                                      p.status === "manualPublished"
                                        ? p.status
                                        : "planned",
                                  }
                                : p,
                            ),
                          }));
                        } catch (ex) {
                          setError((ex as Error).message);
                        }
                      }}
                    >
                      <button
                        className="cc-day-number"
                        aria-label={`Crear publicación el ${key}`}
                        onClick={() => open(key)}
                      >
                        {d.getDate()}
                      </button>
                      {posts
                        .filter((p) => p.scheduledAt.slice(0, 10) === key)
                        .map((p) => (
                          <button
                            draggable
                            onDragStart={(e) =>
                              e.dataTransfer.setData("text/post-id", p.id)
                            }
                            key={p.id}
                            className="cc-calendar-post"
                            onClick={() => setEditing(p)}
                          >
                            <small>
                              {p.scheduledAt.slice(11, 16)} · {p.network}
                            </small>
                            <strong>{p.title}</strong>
                            <small>{STATUS[p.status]}</small>
                          </button>
                        ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div className="cc-toolbar">
            <span className="cc-muted text-sm">
              {posts.filter((p) => !p.scheduledAt).length} borradores sin fecha
            </span>
            <Link href="/redes/publicaciones">Ver publicaciones</Link>
          </div>
        </>
      )}
      {view === "posts" && (
        <>
          <section className="cc-panel cc-section">
            <div className="cc-between mb-4">
              <div>
                <h2>Publicaciones en Instagram</h2>
                <p className="cc-muted text-sm">
                  {igFeed.accounts.length > 0
                    ? igFeed.accounts
                        .map(
                          (a) =>
                            `@${a.username}${a.followersCount !== null ? ` · ${a.followersCount.toLocaleString("es")} seguidores` : ""}${a.mediaCount !== null ? ` · ${a.mediaCount} publicaciones` : ""}`,
                        )
                        .join(" · ")
                    : "Conecta la marca en Ajustes para traer sus publicaciones reales."}
                </p>
              </div>
              <div className="cc-actions">
                <Button
                  size="sm"
                  variant="outline"
                  loading={loadingIg}
                  leading={<RefreshCw size={14} />}
                  onClick={() => void loadInstagramMedia()}
                >
                  Actualizar
                </Button>
                <Link href="/ajustes" className="cc-btn cc-btn-secondary text-sm">
                  Ajustes de conexión
                </Link>
              </div>
            </div>
            {igFeed.errors.length > 0 && (
              <ErrorMessage text={igFeed.errors.join(" · ")} />
            )}
            {igFeed.media.length > 0 ? (
              <div className="cc-feed-grid">
                {igFeed.media.map((item) => {
                  const previewSrc = item.thumbnailUrl || item.mediaUrl;
                  return (
                    <div key={item.id} className="cc-panel p-3 space-y-2">
                      {previewSrc ? (
                        <Image
                          unoptimized
                          width={640}
                          height={640}
                          src={previewSrc}
                          alt={item.caption.slice(0, 80) || "Publicación de Instagram"}
                          className="w-full aspect-square object-cover rounded"
                        />
                      ) : (
                        <div className="w-full aspect-square flex items-center justify-center rounded border border-[var(--line)]">
                          <ImageIcon size={24} />
                        </div>
                      )}
                      <div className="flex items-center justify-between text-xs cc-muted">
                        <span>@{item.accountUsername} · {item.mediaType}</span>
                        <span>
                          {item.timestamp
                            ? new Date(item.timestamp).toLocaleDateString("es-ES")
                            : ""}
                        </span>
                      </div>
                      <p className="text-sm line-clamp-3">
                        {item.caption || "Sin descripción"}
                      </p>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="cc-muted">
                          {item.likeCount ?? 0} me gusta · {item.commentsCount ?? 0} comentarios
                        </span>
                        {item.permalink && (
                          <a
                            href={item.permalink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 underline"
                          >
                            Ver <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : igFeed.connectedCount > 0 ? (
              <p className="cc-muted text-sm">
                Cuenta vinculada sin publicaciones recientes devueltas por la API.
              </p>
            ) : (
              <p className="cc-muted text-sm">
                Aún no hay una cuenta de Instagram guardada para esta selección. Ve a{" "}
                <Link href="/ajustes" className="underline">
                  Ajustes → Conexiones
                </Link>{" "}
                y completa el enlace.
              </p>
            )}
          </section>
          {jobs.length > 0 && (
            <section className="cc-panel cc-section">
              <div className="cc-between mb-4">
                <div>
                  <h2>Cola programada y envíos</h2>
                  <p className="cc-muted text-sm">
                    Publicaciones encoladas para Instagram y estado de los últimos envíos.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  loading={runningDue}
                  onClick={() => void runDueJobs()}
                >
                  Publicar vencidas ahora
                </Button>
              </div>
              {jobs.map((job) => (
                <div className="cc-list-item" key={job.id}>
                  <div>
                    <strong>{job.media_kind.toUpperCase()}</strong>
                    <p className="cc-muted text-sm">
                      {job.scheduled_for
                        ? `Programada para ${new Date(job.scheduled_for).toLocaleString("es-ES")}`
                        : `Enviada el ${new Date(job.created_at).toLocaleString("es-ES")}`}
                      {job.last_error ? ` · Error: ${job.last_error}` : ""}
                    </p>
                  </div>
                  <div className="cc-actions">
                    <span className="cc-badge">{job.status}</span>
                    {job.remote_permalink && (
                      <a
                        href={job.remote_permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs underline"
                      >
                        Ver en Instagram
                      </a>
                    )}
                    {job.status === "scheduled" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void cancelScheduledJob(job.id)}
                      >
                        Cancelar
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </section>
          )}
          {table}
        </>
      )}
      {view === "feed" && (
        <>
          <Notice>
            Vista previa editorial. Arrastra o usa los botones de orden. La
            cuadrícula no cambia ninguna cuenta conectada.
          </Notice>
          {igFeed.media.length > 0 && (
            <section className="cc-panel cc-section mb-6">
              <div className="cc-between mb-4">
                <h2>Feed publicado en Instagram</h2>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={loadingIg}
                  leading={<RefreshCw size={14} />}
                  onClick={() => void loadInstagramMedia()}
                >
                  Actualizar
                </Button>
              </div>
              <div className="cc-feed-grid">
                {igFeed.media.slice(0, 12).map((item) => {
                  const previewSrc = item.thumbnailUrl || item.mediaUrl;
                  return (
                    <a
                      key={item.id}
                      href={item.permalink || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="cc-feed-tile"
                    >
                      {previewSrc ? (
                        <Image
                          unoptimized
                          width={640}
                          height={640}
                          src={previewSrc}
                          alt={item.caption.slice(0, 60) || "Instagram"}
                          className=""
                        />
                      ) : (
                        <span>{item.caption.slice(0, 40) || item.mediaType}</span>
                      )}
                      <small>@{item.accountUsername}</small>
                    </a>
                  );
                })}
              </div>
            </section>
          )}
          <div className="cc-feed">
            <div className="cc-feed-head">
              <div className="cc-feed-avatar">
                {(
                  w.brands.find((b) => b.id === w.selectedBrandId)?.name || "C"
                ).slice(0, 1)}
              </div>
              <div>
                <h2 className="text-xl">
                  {w.brands.find((b) => b.id === w.selectedBrandId)?.handle ||
                    w.brands.find((b) => b.id === w.selectedBrandId)?.name ||
                    "Todas las marcas"}
                </h2>
                <span className="cc-muted text-sm">
                  {posts.length} piezas en tu espacio
                </span>
              </div>
            </div>
            <div className="cc-feed-grid">
              {posts.map((p, index) => (
                <div key={p.id}>
                  <button
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData("text/post-id", p.id)
                    }
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const from = e.dataTransfer.getData("text/post-id");
                      moveFeed(from, p.id);
                    }}
                    className="cc-feed-tile"
                    onClick={() => setEditing(p)}
                  >
                    {p.mediaIds[0] ? (
                      <Media id={p.mediaIds[0]} className="" />
                    ) : (
                      <span>{p.title}</span>
                    )}
                    <small>{STATUS[p.status]}</small>
                  </button>
                  <div className="cc-feed-order">
                    <button
                      disabled={index === 0}
                      onClick={() => moveFeed(p.id, posts[index - 1].id)}
                      aria-label={`Adelantar ${p.title}`}
                    >
                      ← Antes
                    </button>
                    <button
                      disabled={index === posts.length - 1}
                      onClick={() => moveFeed(p.id, posts[index + 1].id)}
                      aria-label={`Retrasar ${p.title}`}
                    >
                      Después →
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {!posts.length && (
              <Empty title="Tu feed empieza con una publicación">
                <Button onClick={() => open()}>Crear publicación</Button>
              </Empty>
            )}
          </div>
        </>
      )}
      {batch && <BatchComposer onClose={() => setBatch(false)} />}{" "}
      {(creating || editing) && (
        <PostComposer
          post={editing ?? undefined}
          day={day}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
