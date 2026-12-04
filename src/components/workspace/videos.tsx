"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ExternalLink,
  Pencil,
  Play,
  Plus,
  Search,
  Star,
  Trash2,
  BookmarkPlus,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
} from "lucide-react";
import {
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Textarea,
} from "@/components/bc";
import {
  ConcurrentVideoChangeError,
  decodeVideos,
  filterVideos,
  normalizeTags,
  notesDocument,
  parseYouTubeId,
  videoClock,
  videoMarks,
  VIDEO_STORAGE_KEY,
  writeVideos,
  type SavedVideo,
  type VideoNoteNode,
} from "@/lib/videos/local";
import {
  NotesEditor,
  type NotesEditorHandle,
} from "@/components/videos/notes-editor";
import { YtPlayer, type YtPlayerHandle } from "@/components/videos/yt-player";
import { isRemoteSyncEnabled } from "@/lib/supabase/remote";
import { BoardEditor, createLinkedBoard, type BoardMeta } from "./boards";

const pendingNotes = new Map<string, { doc: VideoNoteNode; text: string }>();
const EMPTY_FORM = { title: "", url: "", tags: "", notes: "", favorite: false };

export default function VideosPage() {
  const [videos, setVideos] = useState<SavedVideo[]>([]);
  const videosRef = useRef<SavedVideo[]>([]);
  const rawRef = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [favorites, setFavorites] = useState(false);
  const [withNotes, setWithNotes] = useState(false);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [noteRevision, setNoteRevision] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [playerReady, setPlayerReady] = useState(false);
  const [panelVisible, setPanelVisible] = useState(true);
  const [openBoard, setOpenBoard] = useState<BoardMeta | null>(null);
  const [creatingBoard, setCreatingBoard] = useState(false);
  const playerRef = useRef<YtPlayerHandle>(null);
  const notesRef = useRef<NotesEditorHandle>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSyncRef = useRef<SavedVideo[] | null>(null);
  const selected = videos.find((video) => video.id === selectedId);
  const selectedDoc = selected
    ? (pendingNotes.get(selected.id)?.doc ?? notesDocument(selected))
    : null;
  const marks = selectedDoc ? videoMarks(selectedDoc) : [];

  useEffect(() => {
    let initial: SavedVideo[] = [];
    try {
      rawRef.current = localStorage.getItem(VIDEO_STORAGE_KEY);
      initial = decodeVideos(rawRef.current);
      videosRef.current = initial;
      setVideos(initial);
    } catch {
      setBlocked(true);
      setError(
        "No se puede leer tu biblioteca. Los datos originales se conservan; descarga una copia antes de repararlos.",
      );
    }
    setReady(true);

    if (!isRemoteSyncEnabled()) return;
    let active = true;
    void fetch("/api/workspace/videos")
      .then(async (res) => {
        if (!res.ok) throw new Error("No se pudieron cargar los vídeos desde Supabase.");
        const data = (await res.json()) as { videos?: SavedVideo[] };
        if (!active) return;
        const remote = data.videos ?? [];
        if (remote.length > 0) {
          const raw = JSON.stringify(decodeVideos(JSON.stringify(remote)));
          localStorage.setItem(VIDEO_STORAGE_KEY, raw);
          rawRef.current = raw;
          const saved = decodeVideos(raw);
          videosRef.current = saved;
          setVideos(saved);
          setBlocked(false);
          setError(null);
        } else if (initial.length > 0) {
          await fetch("/api/workspace/videos", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ videos: initial }),
          });
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Error al sincronizar vídeos.");
        }
      });

    const flush = () => {
      if (!pendingSyncRef.current) return;
      const payload = pendingSyncRef.current;
      pendingSyncRef.current = null;
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      void fetch("/api/workspace/videos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videos: payload }),
        keepalive: true,
      }).catch((err: unknown) => {
        console.warn("Error al sincronizar vídeos al salir:", err);
      });
    };
    window.addEventListener("pagehide", flush);
    return () => {
      active = false;
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  useEffect(() => {
    if (!editing && pendingNotes.size === 0) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [editing, noteRevision]);

  const commit = (next: SavedVideo[]): boolean => {
    if (blocked || !ready) return false;
    try {
      const raw = writeVideos(localStorage, rawRef.current, next);
      rawRef.current = raw;
      const saved = decodeVideos(raw);
      videosRef.current = saved;
      setVideos(saved);
      setError(null);
      if (isRemoteSyncEnabled()) {
        pendingSyncRef.current = saved;
        if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
        syncTimerRef.current = setTimeout(() => {
          const payload = pendingSyncRef.current;
          pendingSyncRef.current = null;
          syncTimerRef.current = null;
          if (!payload) return;
          void fetch("/api/workspace/videos", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ videos: payload }),
          }).then(async (res) => {
            if (!res.ok) {
              const errData = (await res.json().catch(() => ({}))) as { error?: string };
              setError(errData.error || "No se pudo guardar la biblioteca en Supabase.");
            }
          }).catch((err: unknown) => {
            setError(err instanceof Error ? err.message : "Error de red al guardar en Supabase.");
          });
        }, 300);
      }
      return true;
    } catch (reason) {
      setError(
        reason instanceof ConcurrentVideoChangeError
          ? "Tu biblioteca ha cambiado en otra pestaña. Conserva el texto pendiente y recarga esta página antes de guardar."
          : "No se han guardado los cambios. Revisa el espacio o los permisos de almacenamiento del navegador y vuelve a intentarlo.",
      );
      return false;
    }
  };

  const tags = useMemo(() => {
    const all = new Map<string, string>();
    videos.forEach((video) =>
      video.tags.forEach((item) => all.set(item.toLocaleLowerCase("es"), item)),
    );
    return Array.from(all.values()).sort((a, b) => a.localeCompare(b, "es"));
  }, [videos]);
  const filtered = filterVideos(videos, query, tag, favorites, withNotes);

  const openEditor = (video?: SavedVideo) => {
    setForm(
      video
        ? {
            title: video.title,
            url: video.url,
            tags: video.tags.join(", "),
            notes: pendingNotes.get(video.id)?.text ?? video.notes,
            favorite: video.favorite,
          }
        : EMPTY_FORM,
    );
    setEditing(video?.id ?? "new");
    setFormError(null);
    setNotice(null);
  };

  const saveVideo = (event: FormEvent) => {
    event.preventDefault();
    const id = parseYouTubeId(form.url);
    if (!id) {
      setFormError("Introduce un enlace válido de YouTube, Shorts o youtu.be.");
      return;
    }
    if (!form.title.trim()) {
      setFormError("Escribe un título para encontrar el vídeo.");
      return;
    }
    const nextTags = normalizeTags(form.tags);
    if (nextTags.length > 30 || nextTags.some((item) => item.length > 60)) {
      setFormError("Usa hasta 30 etiquetas de 60 caracteres como máximo.");
      return;
    }
    if (
      videosRef.current.some((video) => video.id === id && video.id !== editing)
    ) {
      setFormError("Este vídeo ya está en tu biblioteca.");
      return;
    }
    const previous = videosRef.current.find((video) => video.id === editing);
    const pending = previous ? pendingNotes.get(previous.id) : undefined;
    const video: SavedVideo = {
      ...previous,
      id,
      title: form.title.trim(),
      url: `https://www.youtube.com/watch?v=${id}`,
      tags: nextTags,
      notes: pending?.text ?? previous?.notes ?? form.notes,
      ...(pending ? { notesDoc: pending.doc } : {}),
      favorite: form.favorite,
      createdAt: previous?.createdAt ?? new Date().toISOString(),
      ...(previous && previous.id !== id
        ? { positionSeconds: 0, durationSeconds: 0 }
        : {}),
    };
    const next = previous
      ? videosRef.current.map((item) =>
          item.id === previous.id ? video : item,
        )
      : [video, ...videosRef.current];
    if (commit(next)) {
      if (previous) pendingNotes.delete(previous.id);
      setEditing(null);
      setSelectedId(id);
      setNotice("Vídeo guardado");
    }
  };

  const saveNotes = (video: SavedVideo, doc: VideoNoteNode, notes: string) => {
    pendingNotes.set(video.id, { doc, text: notes });
    const next = videosRef.current.map((item) =>
      item.id === video.id ? { ...item, notes, notesDoc: doc } : item,
    );
    if (commit(next)) pendingNotes.delete(video.id);
    setNoteRevision((revision) => revision + 1);
  };

  const navigate = (id: string | null) => {
    if (selectedId && pendingNotes.has(selectedId)) {
      setError(
        "Las notas siguen pendientes de guardar. Reintenta el guardado o copia el texto antes de cambiar de vídeo.",
      );
      return;
    }
    setSelectedId(id);
    setPlayerReady(false);
    setDeleteId(null);
    setNotice(null);
  };

  const toggleFavorite = (video: SavedVideo) => {
    commit(
      videosRef.current.map((item) =>
        item.id === video.id ? { ...item, favorite: !item.favorite } : item,
      ),
    );
  };

  const saveProgress = (id: string, seconds: number, duration: number) => {
    if (!videosRef.current.some((video) => video.id === id)) return;
    commit(
      videosRef.current.map((video) =>
        video.id === id
          ? { ...video, positionSeconds: seconds, durationSeconds: duration }
          : video,
      ),
    );
  };

  const showBoard = async (video: SavedVideo) => {
    setCreatingBoard(true);
    try {
      const board = await createLinkedBoard(
        video.boardId ?? `video-${video.id}`,
        `Vídeo · ${video.title}`,
      );
      if (
        commit(
          videosRef.current.map((item) =>
            item.id === video.id
              ? { ...item, boardId: board.id, notesMode: "board" }
              : item,
          ),
        )
      )
        setOpenBoard(board);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se ha podido abrir la pizarra.",
      );
    } finally {
      setCreatingBoard(false);
    }
  };

  const removeVideo = (video: SavedVideo) => {
    if (commit(videosRef.current.filter((item) => item.id !== video.id))) {
      pendingNotes.delete(video.id);
      setSelectedId(null);
      setDeleteId(null);
      setNotice("Vídeo eliminado de la biblioteca");
    }
  };

  const downloadOriginal = () => {
    if (!rawRef.current) return;
    const url = URL.createObjectURL(
      new Blob([rawRef.current], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "cerebral-carlos-youtube-copia.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        display
        title="YouTube"
        actions={
          !editing && (
            <Button
              variant="primary"
              disabled={
                !ready ||
                blocked ||
                Boolean(selectedId && pendingNotes.has(selectedId))
              }
              leading={<Plus size={16} aria-hidden="true" />}
              onClick={() => openEditor()}
            >
              Añadir vídeo
            </Button>
          )
        }
      />
      {error && (
        <div
          role="alert"
          className="space-y-3 rounded-card bg-surface-panel p-panel text-ink-red"
        >
          <p>{error}</p>
          {blocked && rawRef.current && (
            <Button onClick={downloadOriginal}>Descargar copia original</Button>
          )}
        </div>
      )}
      {notice && (
        <p role="status" className="text-meta text-text-muted">
          {notice}
        </p>
      )}
      {!ready ? (
        <p role="status" className="text-text-muted">
          Cargando biblioteca…
        </p>
      ) : editing ? (
        <Card>
          <form onSubmit={saveVideo} className="grid gap-4 sm:grid-cols-2">
            <h2 className="text-h2 font-semibold sm:col-span-2">
              {editing === "new" ? "Añadir vídeo" : "Editar vídeo"}
            </h2>
            <Field label="Título" htmlFor="video-title">
              <Input
                id="video-title"
                autoFocus
                required
                maxLength={200}
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
              />
            </Field>
            <Field label="Enlace de YouTube" htmlFor="video-url">
              <Input
                id="video-url"
                required
                inputMode="url"
                maxLength={2000}
                value={form.url}
                onChange={(event) =>
                  setForm({ ...form, url: event.target.value })
                }
                placeholder="https://www.youtube.com/watch?v=…"
              />
            </Field>
            <Field
              label="Etiquetas separadas por comas"
              htmlFor="video-tags"
              className="sm:col-span-2"
            >
              <Input
                id="video-tags"
                maxLength={1800}
                value={form.tags}
                onChange={(event) =>
                  setForm({ ...form, tags: event.target.value })
                }
              />
            </Field>
            {editing === "new" && (
              <Field
                label="Notas iniciales"
                htmlFor="video-notes"
                className="sm:col-span-2"
              >
                <Textarea
                  id="video-notes"
                  rows={6}
                  maxLength={100000}
                  value={form.notes}
                  onChange={(event) =>
                    setForm({ ...form, notes: event.target.value })
                  }
                />
              </Field>
            )}
            <label className="flex min-h-11 items-center gap-2 text-control sm:col-span-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-current"
                checked={form.favorite}
                onChange={(event) =>
                  setForm({ ...form, favorite: event.target.checked })
                }
              />
              Guardar en favoritos
            </label>
            {formError && (
              <p role="alert" className="text-ink-red sm:col-span-2">
                {formError}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
              <Button type="button" onClick={() => setEditing(null)}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                Guardar vídeo
              </Button>
            </div>
          </form>
        </Card>
      ) : selected ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="ghost"
              leading={<ArrowLeft size={16} aria-hidden="true" />}
              onClick={() => navigate(null)}
            >
              Volver a la biblioteca
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button
                aria-pressed={selected.favorite}
                onClick={() => toggleFavorite(selected)}
                leading={
                  <Star
                    size={16}
                    fill={selected.favorite ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                }
              >
                {selected.favorite ? "En favoritos" : "Favorito"}
              </Button>
              <Button
                leading={<Pencil size={16} aria-hidden="true" />}
                onClick={() => openEditor(selected)}
              >
                Editar vídeo
              </Button>
              <Button
                variant="ghost"
                aria-label={`Eliminar ${selected.title}`}
                onClick={() => setDeleteId(selected.id)}
              >
                <Trash2 size={16} aria-hidden="true" />
              </Button>
            </div>
          </div>
          {deleteId === selected.id && (
            <Card className="flex flex-wrap items-center justify-between gap-3">
              <p>
                ¿Eliminar este vídeo y sus notas de la biblioteca?
                {selected.boardId ? " La pizarra se conserva en Pizarras." : ""}
              </p>
              <div className="flex gap-2">
                <Button onClick={() => setDeleteId(null)}>Conservar</Button>
                <Button variant="danger" onClick={() => removeVideo(selected)}>
                  Eliminar vídeo
                </Button>
              </div>
            </Card>
          )}
          <div
            className={`grid min-w-0 items-start gap-4 ${panelVisible ? "xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" : ""}`}
          >
            <div className="min-w-0 space-y-4">
              <YtPlayer
                key={selected.id}
                ref={playerRef}
                videoId={selected.id}
                start={selected.positionSeconds ?? 0}
                title={selected.title}
                onProgress={(seconds, duration) =>
                  saveProgress(selected.id, seconds, duration)
                }
                onReadyChange={setPlayerReady}
              />
              <h2 className="break-words text-h2 font-semibold">
                {selected.title}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {selected.tags.map((item) => (
                  <span
                    key={item}
                    className="max-w-full break-words rounded-badge bg-surface-inset px-2 py-1 text-meta text-text-muted"
                  >
                    {item}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={`${selected.url}&t=${Math.floor(selected.positionSeconds ?? 0)}`}
                  onClick={(event) => {
                    event.currentTarget.href = `${selected.url}&t=${Math.floor(playerRef.current?.time() ?? selected.positionSeconds ?? 0)}`;
                  }}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 text-control text-text-secondary underline underline-offset-4"
                >
                  Ver en YouTube
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
                <Button
                  variant="ghost"
                  leading={
                    panelVisible ? (
                      <PanelRightClose size={16} aria-hidden="true" />
                    ) : (
                      <PanelRightOpen size={16} aria-hidden="true" />
                    )
                  }
                  onClick={() => setPanelVisible(!panelVisible)}
                >
                  {panelVisible ? "Ocultar notas" : "Mostrar notas"}
                </Button>
              </div>
              {(selected.positionSeconds ?? 0) > 0 && (
                <p className="text-meta text-text-muted">
                  Reanudar desde {videoClock(selected.positionSeconds ?? 0)}
                </p>
              )}
            </div>
            <Card className={`space-y-3 ${panelVisible ? "" : "hidden"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-h3 font-semibold">Notas</h2>
                <span role="status" className="text-meta text-text-muted">
                  {pendingNotes.has(selected.id)
                    ? "Sin guardar"
                    : "Guardadas en este navegador"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={!playerReady}
                  leading={<BookmarkPlus size={16} aria-hidden="true" />}
                  onClick={() =>
                    notesRef.current?.addMark(playerRef.current?.time() ?? 0)
                  }
                >
                  Añadir marca
                </Button>
                <Button
                  loading={creatingBoard}
                  leading={<PenTool size={16} aria-hidden="true" />}
                  onClick={() => void showBoard(selected)}
                >
                  {selected.boardId ? "Abrir pizarra" : "Crear pizarra"}
                </Button>
              </div>
              {marks.length > 0 && (
                <nav
                  aria-label="Marcas del vídeo"
                  className="flex flex-wrap gap-2"
                >
                  {marks.map((mark) => (
                    <Button
                      key={mark.seconds}
                      disabled={!playerReady}
                      title={mark.label || videoClock(mark.seconds)}
                      onClick={() => playerRef.current?.seek(mark.seconds)}
                    >
                      {videoClock(mark.seconds)}
                    </Button>
                  ))}
                </nav>
              )}
              <NotesEditor
                key={selected.id}
                ref={notesRef}
                initial={selectedDoc ?? notesDocument(selected)}
                onChange={(doc, text) => saveNotes(selected, doc, text)}
                onSeek={(seconds) => playerRef.current?.seek(seconds)}
              />
              {pendingNotes.has(selected.id) && (
                <Button
                  onClick={() => {
                    const pending = pendingNotes.get(selected.id);
                    if (pending) saveNotes(selected, pending.doc, pending.text);
                  }}
                >
                  Reintentar guardado
                </Button>
              )}
            </Card>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Field
              label="Buscar en vídeos y notas"
              htmlFor="video-search"
              className="min-w-0 flex-1"
            >
              <div className="relative">
                <Search
                  size={16}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                />
                <Input
                  id="video-search"
                  className="pl-9"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
            </Field>
            <Field label="Etiqueta" htmlFor="video-filter">
              <select
                id="video-filter"
                className="h-field max-w-full rounded-control border border-border-dark bg-field px-field-x text-control"
                value={tag}
                onChange={(event) => setTag(event.target.value)}
              >
                <option value="">Todas las etiquetas</option>
                {tags.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Field>
            <Button
              aria-pressed={favorites}
              variant={favorites ? "primary" : "secondary"}
              onClick={() => setFavorites(!favorites)}
            >
              Favoritos
            </Button>
            <Button
              aria-pressed={withNotes}
              variant={withNotes ? "primary" : "secondary"}
              onClick={() => setWithNotes(!withNotes)}
            >
              Con notas
            </Button>
          </div>
          {videos.length === 0 ? (
            <Card className="py-12 text-center">
              <h2 className="text-h2 font-semibold">
                Tu biblioteca empieza con un vídeo
              </h2>
              <p className="mt-2 text-text-muted">
                Añade un enlace de YouTube y guarda tus etiquetas y notas.
              </p>
            </Card>
          ) : filtered.length === 0 ? (
            <Card className="space-y-3">
              <p>No hay vídeos con estos filtros.</p>
              <Button
                onClick={() => {
                  setQuery("");
                  setTag("");
                  setFavorites(false);
                  setWithNotes(false);
                }}
              >
                Limpiar filtros
              </Button>
            </Card>
          ) : (
            <>
              <p className="text-meta text-text-muted">
                {filtered.length} {filtered.length === 1 ? "vídeo" : "vídeos"}
              </p>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {filtered.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    onOpen={() => navigate(video.id)}
                    onFavorite={() => toggleFavorite(video)}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
      {openBoard && (
        <BoardEditor
          board={openBoard}
          backLabel="Volver al vídeo"
          onBack={() => setOpenBoard(null)}
        />
      )}
    </div>
  );
}

function VideoCard({
  video,
  onOpen,
  onFavorite,
}: {
  video: SavedVideo;
  onOpen: () => void;
  onFavorite: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <article className="min-w-0 space-y-3">
      <button
        onClick={onOpen}
        aria-label={`Abrir ${video.title}`}
        className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-card border border-transparent bg-surface-inset text-text-muted focus-visible:border-border-strong"
      >
        {imageFailed ? (
          <Play size={32} strokeWidth={1} aria-hidden="true" />
        ) : (
          <Image
            src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
            className="object-cover"
            onError={() => setImageFailed(true)}
          />
        )}
      </button>
      <div className="flex min-w-0 items-start gap-2">
        <button
          className="min-w-0 flex-1 break-words text-left text-h3 font-medium hover:underline"
          onClick={onOpen}
        >
          {video.title}
        </button>
        <Button
          variant="ghost"
          aria-label={`${video.favorite ? "Quitar de" : "Añadir a"} favoritos ${video.title}`}
          aria-pressed={video.favorite}
          onClick={onFavorite}
        >
          <Star
            size={16}
            fill={video.favorite ? "currentColor" : "none"}
            aria-hidden="true"
          />
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {video.notes.trim() && (
          <span className="text-meta text-text-muted">Con notas</span>
        )}
        {video.tags.map((tag) => (
          <span
            key={tag}
            className="max-w-full break-words rounded-badge bg-surface-inset px-2 py-1 text-meta text-text-muted"
          >
            {tag}
          </span>
        ))}
      </div>
    </article>
  );
}
