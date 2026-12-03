"use client";

import "./doc-editor.css";
import { sanitizeHtml } from "./html";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  EditorContent,
  useEditor,
  type Editor,
  type JSONContent,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import FontFamily from "@tiptap/extension-font-family";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { WB_FONT_VARS } from "@/components/pizarra/fonts";
import {
  Button,
  IconButton,
  IconChevronLeft,
  IconDownload,
  StatusLight,
  TerminalLoader,
  cx,
} from "@/components/bc";
import {
  BlockAttrs,
  DocShortcuts,
  FontPreview,
  FontSize,
  PageBreak,
} from "./extensions";
import { DocToolbar } from "./toolbar";
import { uploadImageData } from "@/lib/storage/upload";
import { compressImage } from "./image";
import {
  DEFAULT_DOC_TITLE,
  clearBackup,
  isLocalDocId,
  loadDoc,
  readBackup,
  saveDoc,
  writeBackup,
  type DocFull,
  type DocPatch,
} from "./store";
import { useRouter } from "next/navigation";
import { download } from "@/lib/local/store";
import { askConfirm } from "@/components/bc/dialog";

const MM = 96 / 25.4;
const SHEET_PX = 210 * MM;
const PAGE_CONTENT_MM = 297 - 50;
const ZOOM_KEY = "cc-doc-zoom";
const SAVE_DELAY = 800;
const KEEPALIVE_MAX = 60_000;

type SaveState = "saved" | "saving" | "offline" | "error";

export function StarIcon({
  filled,
  size = 16,
}: {
  filled: boolean;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2.5l2.9 5.88 6.49.95-4.7 4.58 1.11 6.46L12 17.83 6.2 20.37l1.11-6.46-4.7-4.58 6.49-.95L12 2.5z" />
    </svg>
  );
}

export function DocEditor({
  docId,
  onBack,
}: {
  docId: string;
  onBack: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [doc, setDoc] = useState<DocFull | null>(null);
  const [recovered, setRecovered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setDoc(null);
    loadDoc(docId)
      .then((d) => {
        if (cancelled) return;
        const b = readBackup(docId);
        if (b && +new Date(b.savedAt) > +new Date(d.updatedAt)) {
          setDoc({ ...d, ...b, content: b.content ?? d.content });
          setRecovered(true);
        } else {
          if (b) clearBackup(docId);
          setDoc(d);
        }
      })
      .catch((e) => {
        if (cancelled) return;
        setError(
          e instanceof Error
            ? e.message
            : "No se ha podido abrir el documento.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [docId, attempt]);

  if (!mounted) return null;
  return createPortal(
    <div
      className={cx(
        WB_FONT_VARS,
        "cc-doc-root fixed inset-0 z-[60] flex flex-col bg-bg-secondary text-text-main",
      )}
    >
      <style>{"@page { size: A4; margin: 0; }"}</style>
      {doc ? (
        <LoadedEditor
          key={doc.id}
          initial={doc}
          recovered={recovered}
          onBack={onBack}
        />
      ) : (
        <>
          <header className="cc-doc-chrome flex h-14 shrink-0 items-center gap-3 border-b border-border bg-bg-sidebar px-3 sm:px-4">
            <BackButton onClick={onBack} />
          </header>
          <div className="grid flex-1 place-items-center px-6 text-center">
            {error ? (
              <div className="flex max-w-sm flex-col items-center gap-4">
                <StatusLight signal="red" label="No se ha podido abrir" />
                <p className="text-body text-text-muted" role="alert">
                  {error}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={onBack}>
                    Volver
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => setAttempt((n) => n + 1)}
                  >
                    Reintentar
                  </Button>
                </div>
              </div>
            ) : (
              <TerminalLoader label="abriendo documento" />
            )}
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="touch-target inline-flex h-9 shrink-0 items-center gap-1 rounded-full pl-1.5 pr-3 text-control text-text-muted transition-colors hover:bg-bg-tertiary hover:text-text-main"
      aria-label="Volver a Documentos"
    >
      <IconChevronLeft size={16} />
      <span className="hidden sm:inline">Documentos</span>
    </button>
  );
}

function LoadedEditor({
  initial,
  recovered,
  onBack,
}: {
  initial: DocFull;
  recovered: boolean;
  onBack: () => void;
}) {
  const router = useRouter();
  const exportedDraft = useRef<string | null>(null);
  const leaving = useRef(false);
  const id = initial.id;
  const local = isLocalDocId(id);
  const [title, setTitle] = useState(initial.title);
  const [favorite, setFavorite] = useState(initial.favorite);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    recovered ? "Se han recuperado cambios que no llegaron a guardarse." : null,
  );
  const [linkRequest, setLinkRequest] = useState(0);
  const [zoom, setZoom] = useState(100);
  const zoomRef = useRef(100);
  const [fit, setFit] = useState(1);
  const [pages, setPages] = useState(1);

  const editorRef = useRef<Editor | null>(null);
  const pending = useRef<{
    title?: string;
    favorite?: boolean;
    content?: true;
  } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef<Promise<boolean> | null>(null);
  const again = useRef(false);
  const alive = useRef(true);
  const firstQueued = useRef<number | null>(null);

  const buildPatch = useCallback(
    (p: NonNullable<typeof pending.current>): DocPatch => {
      const out: DocPatch = {};
      if (p.title !== undefined) out.title = p.title;
      if (p.favorite !== undefined) out.favorite = p.favorite;
      const ed = editorRef.current;
      if (p.content && ed && !ed.isDestroyed) {
        out.content = ed.getJSON() as DocPatch["content"];
        out.html = ed.getHTML();
        out.wordCount = ed.storage.characterCount.words() as number;
      }
      return out;
    },
    [],
  );

  const flush = useCallback(
    (opts?: { keepalive?: boolean }): Promise<boolean> => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (retry.current) {
        clearTimeout(retry.current);
        retry.current = null;
      }
      if (inflight.current) {
        again.current = true;
        return inflight.current;
      }
      const p = pending.current;
      if (!p) return Promise.resolve(true);
      pending.current = null;
      firstQueued.current = null;
      const patch = buildPatch(p);
      if (alive.current) setSaveState("saving");
      const body = JSON.stringify(patch);
      const run = (async () => {
        try {
          await saveDoc(id, patch, {
            keepalive: !!opts?.keepalive && body.length < KEEPALIVE_MAX,
          });
          if (!pending.current) clearBackup(id);
          if (alive.current) {
            setSaveState(pending.current ? "saving" : "saved");
            setSaveError(null);
          }
          return true;
        } catch (e) {
          const cur = pending.current;
          pending.current = {
            ...p,
            ...(cur ?? {}),
            content: p.content || cur?.content,
          };
          const backedUp = writeBackup(id, {
            ...patch,
            ...buildPatch(pending.current),
          });
          if (alive.current) {
            setSaveState("error");
            setSaveError(
              `${e instanceof Error ? e.message : "No se ha podido guardar."} ${backedUp ? "Existe una copia de recuperación local." : "Tampoco se pudo escribir la copia de recuperación."}`,
            );
          }
          return false;
        } finally {
          inflight.current = null;
          if (again.current) {
            again.current = false;
            if (pending.current) void flush();
          }
        }
      })();
      inflight.current = run;
      return run;
    },
    [buildPatch, id],
  );

  const queue = useCallback(
    (
      p: { title?: string; favorite?: boolean; content?: true },
      delay = SAVE_DELAY,
    ) => {
      exportedDraft.current = null;
      pending.current = { ...(pending.current ?? {}), ...p };
      setSaveState((s) => (s === "offline" ? s : "saving"));
      if (timer.current) clearTimeout(timer.current);
      if (firstQueued.current === null) firstQueued.current = Date.now();
      const wait = Date.now() - firstQueued.current > 5000 ? 0 : delay;
      timer.current = setTimeout(() => {
        void flush();
      }, wait);
    },
    [flush],
  );

  const onPasteFiles = useCallback((files: File[]) => {
    const ed = editorRef.current;
    if (!ed) return;
    void (async () => {
      for (const f of files) {
        try {
          const src = await uploadImageData(await compressImage(f), "docs");
          ed.chain()
            .focus()
            .setImage({ src, alt: f.name.replace(/\.[^.]+$/, "") })
            .run();
        } catch (error) {
          setNotice(
            error instanceof Error
              ? error.message
              : "No se ha podido insertar la imagen. Inténtalo de nuevo.",
          );
        }
      }
    })();
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Underline,
      TextStyle,
      FontSize,
      Color,
      FontFamily,
      FontPreview,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
      }),
      Image.configure({ allowBase64: true }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      TaskList,
      TaskItem.configure({ nested: true }),
      Subscript,
      Superscript,
      Placeholder.configure({ placeholder: "Empieza a escribir…" }),
      CharacterCount,
      BlockAttrs,
      PageBreak,
      DocShortcuts.configure({ onLink: () => setLinkRequest((n) => n + 1) }),
    ],
    content: initial.html
      ? sanitizeHtml(initial.html)
      : (initial.content as JSONContent),
    editorProps: {
      attributes: {
        class: "doc-prose",
        spellcheck: "true",
        "aria-label": "Contenido del documento",
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) =>
          f.type.startsWith("image/"),
        );
        if (!files.length) return false;
        event.preventDefault();
        onPasteFiles(files);
        return true;
      },
      handleDrop: (_view, event) => {
        const files = Array.from(
          (event as DragEvent).dataTransfer?.files ?? [],
        ).filter((f) => f.type.startsWith("image/"));
        if (!files.length) return false;
        event.preventDefault();
        onPasteFiles(files);
        return true;
      },
      handleClick: (_view, _pos, event) => {
        const a = (event.target as HTMLElement).closest("a");
        if (a && (event.metaKey || event.ctrlKey)) {
          window.open(a.href, "_blank", "noopener,noreferrer");
          return true;
        }
        return false;
      },
    },
    onCreate: ({ editor: ed }) => {
      editorRef.current = ed;
    },
    onUpdate: () => queue({ content: true }),
    onBlur: () => {
      void flush();
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);
  useEffect(() => {
    if (editor && recovered) queue({ content: true, title: initial.title }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  useEffect(() => {
    alive.current = true;
    const onHide = () => {
      if (document.visibilityState === "hidden")
        void flush({ keepalive: true });
    };
    const onPageHide = () => {
      void flush({ keepalive: true });
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!pending.current && !inflight.current) return;
      void flush({ keepalive: true });
      e.preventDefault();
      e.returnValue = "";
    };
    const onOnline = () => {
      if (pending.current) void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("online", onOnline);
      void flush({ keepalive: true });
      alive.current = false;
      if (retry.current) clearTimeout(retry.current);
    };
  }, [flush]);

  const draftSnapshot = useCallback(
    () =>
      JSON.stringify({
        ...initial,
        ...buildPatch({ content: true, title, favorite }),
      }),
    [initial, buildPatch, title, favorite],
  );

  const exportDraft = () => {
    const snapshot = draftSnapshot();
    download(snapshot, `${title.trim() || DEFAULT_DOC_TITLE}.json`);
    exportedDraft.current = snapshot;
    setNotice("Descarga solicitada. Comprueba el archivo antes de salir.");
  };

  const canLeave = useCallback(async () => {
    // CRÍTICO: espera también la edición que llegó durante la escritura anterior.
    let ok = await flush();
    if (ok && pending.current) ok = await flush();
    if (ok && !pending.current && !inflight.current) return true;
    setSaveState("error");
    if (exportedDraft.current !== draftSnapshot()) {
      setNotice("Guarda los cambios o descarga el borrador antes de salir.");
      return false;
    }
    return askConfirm({
      title: "¿Has comprobado el borrador descargado?",
      message:
        "El guardado local ha fallado. Salir descartará la edición que sigue abierta. Continúa solo si has comprobado que el archivo descargado contiene tus últimos cambios.",
      confirmLabel: "He comprobado la copia; salir",
      danger: true,
    });
  }, [flush, draftSnapshot]);

  const goBack = async () => {
    if (await canLeave()) onBack();
  };

  useEffect(() => {
    const onNavigate = (event: MouseEvent) => {
      const target =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(target instanceof HTMLAnchorElement) ||
        target.target === "_blank" ||
        target.hasAttribute("download") ||
        (!pending.current && !inflight.current)
      )
        return;
      const url = new URL(target.href, location.href);
      if (url.origin !== location.origin) return;
      event.preventDefault();
      event.stopPropagation();
      if (leaving.current) return;
      leaving.current = true;
      void canLeave()
        .then((ok) => {
          if (ok) router.push(url.pathname + url.search + url.hash);
        })
        .finally(() => {
          leaving.current = false;
        });
    };
    document.addEventListener("click", onNavigate, true);
    return () => document.removeEventListener("click", onNavigate, true);
  }, [canLeave, router]);

  useEffect(() => {
    try {
      const z = Number(window.localStorage.getItem(ZOOM_KEY));
      if (z >= 50 && z <= 200) {
        zoomRef.current = z;
        setZoom(z);
      }
    } catch {}
  }, []);
  const changeZoom = (z: number) => {
    zoomRef.current = z;
    setZoom(z);
    try {
      window.localStorage.setItem(ZOOM_KEY, String(z));
    } catch {}
  };
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const clamp = (z: number) => Math.round(Math.max(50, Math.min(200, z)));
    const el = scrollRef.current;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      changeZoom(
        clamp(
          zoomRef.current *
            Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0025)),
        ),
      );
    };
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        changeZoom(clamp(zoomRef.current + 10));
      } else if (e.key === "-") {
        e.preventDefault();
        changeZoom(clamp(zoomRef.current - 10));
      } else if (e.key === "0") {
        e.preventDefault();
        changeZoom(100);
      }
    };
    el?.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      el?.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const sheetRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const pad = window.innerWidth < 640 ? 16 : 48;
      setFit((el.clientWidth - pad * 2) / SHEET_PX);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = Math.max(0.2, Math.min(zoom / 100, fit));

  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const mm = el.getBoundingClientRect().height / scale / MM;
      setPages(Math.max(1, Math.ceil((mm - 50 - 0.5) / PAGE_CONTENT_MM)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [scale]);

  const [printing, setPrinting] = useState(false);
  const downloadPdf = useCallback(async () => {
    setPrinting(true);
    void flush();
    try {
      await document.fonts.ready;
    } catch {}
    const prev = document.title;
    let restored = false;
    const restore = () => {
      if (restored) return;
      restored = true;
      document.title = prev;
      window.removeEventListener("afterprint", restore);
      setPrinting(false);
    };
    document.title = (title.trim() || DEFAULT_DOC_TITLE).replace(
      /[\\/:*?"<>|]+/g,
      "-",
    );
    window.addEventListener("afterprint", restore);
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    window.print();
    setTimeout(restore, 60_000);
  }, [flush, title]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "p"
      ) {
        e.preventDefault();
        void downloadPdf();
      }
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "s"
      ) {
        e.preventDefault();
        void flush();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [downloadPdf, flush]);

  const onTitle = (v: string) => {
    setTitle(v);
    queue({ title: v.trim() || DEFAULT_DOC_TITLE });
  };
  const toggleFav = () => {
    const next = !favorite;
    setFavorite(next);
    queue({ favorite: next }, 0);
  };

  const words =
    (editor?.storage.characterCount.words() as number | undefined) ??
    initial.wordCount;

  const status = (() => {
    if (saveState === "saving")
      return <StatusLight signal="yellow" pulse label="Guardando…" />;
    if (saveState === "offline")
      return <StatusLight signal="red" label="Sin conexión" />;
    if (saveState === "error")
      return <StatusLight signal="red" label="Error al guardar" />;
    return (
      <StatusLight
        signal={local ? "blue" : "lime"}
        label={local ? "Guardado en este navegador" : "Guardado"}
      />
    );
  })();

  return (
    <>
      <header className="cc-doc-chrome flex h-14 shrink-0 items-center gap-2 border-b border-border bg-bg-sidebar px-2 sm:gap-3 sm:px-4">
        <BackButton onClick={() => void goBack()} />
        <span aria-hidden className="hidden h-5 w-px bg-border-dark sm:block" />
        <input
          value={title}
          onChange={(e) => onTitle(e.target.value)}
          onBlur={() => {
            if (!title.trim()) setTitle(DEFAULT_DOC_TITLE);
            void flush();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              editor?.commands.focus("start");
            }
          }}
          placeholder={DEFAULT_DOC_TITLE}
          aria-label="Título del documento"
          maxLength={200}
          className="h-9 min-w-0 flex-1 truncate rounded-control border border-transparent bg-transparent px-2 text-lead font-semibold tracking-tight text-text-main outline-none transition-colors hover:border-border-dark focus:border-border-strong focus:bg-bg-tertiary max-sm:text-[16px] sm:max-w-[520px]"
        />
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
          <span
            className="hidden md:inline-flex"
            title={saveError ?? undefined}
            aria-live="polite"
          >
            {status}
          </span>
          <span className="hidden font-mono text-meta text-text-light lg:inline">
            {words.toLocaleString("es-ES")}{" "}
            {words === 1 ? "palabra" : "palabras"}
          </span>
          <IconButton
            label={favorite ? "Quitar de favoritos" : "Añadir a favoritos"}
            aria-pressed={favorite}
            onClick={toggleFav}
            className={cx(
              "touch-target [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11",
              favorite
                ? "text-sig-yellow"
                : "text-text-muted hover:text-sig-yellow",
            )}
          >
            <StarIcon filled={favorite} />
          </IconButton>
          <span className="group relative inline-flex">
            <Button
              variant="primary"
              size="md"
              leading={<IconDownload size={15} />}
              onClick={() => void downloadPdf()}
              loading={printing}
              aria-label="Descargar PDF"
            >
              <span className="hidden sm:inline">Descargar PDF</span>
              <span className="sm:hidden">PDF</span>
            </Button>
            <span
              role="tooltip"
              className="pointer-events-none absolute right-0 top-full z-[70] mt-2 w-64 rounded-lg border border-border-dark bg-bg-elevated px-3 py-2 text-meta leading-snug text-text-secondary opacity-0 shadow-menu transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:hidden"
            >
              Se abre el diálogo de impresión del navegador: elige{" "}
              <b className="text-text-main">«Guardar como PDF»</b>. Texto
              vectorial y archivo ligero, como en Google Docs.
            </span>
          </span>
        </div>
      </header>

      <div className="cc-doc-chrome flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg-sidebar px-3 py-1.5 md:hidden">
        {status}
        <span className="font-mono text-meta text-text-light">
          {words.toLocaleString("es-ES")} palabras
        </span>
      </div>

      {editor && (
        <DocToolbar
          editor={editor}
          zoom={zoom}
          effectiveZoom={Math.round(scale * 100)}
          onZoom={changeZoom}
          linkRequest={linkRequest}
        />
      )}

      {(notice || saveState === "error") && (
        <div className="cc-doc-chrome flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg-primary px-4 py-2 text-control">
          <span
            className={
              saveState === "error" ? "text-accent-red" : "text-text-muted"
            }
            role="status"
          >
            {saveState === "error"
              ? `${notice ? `${notice} ` : ""}No se ha podido guardar: ${saveError ?? "error desconocido"}. Mantén el editor abierto hasta guardar o descargar el borrador.`
              : notice}
          </span>
          {saveState === "error" ? (
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => void flush()}>
                Reintentar
              </Button>
              <Button size="sm" variant="primary" onClick={exportDraft}>
                Descargar borrador
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setNotice(null)}>
              Entendido
            </Button>
          )}
        </div>
      )}

      <div
        ref={scrollRef}
        className="cc-doc-scroll relative flex-1 overflow-auto bg-bg-secondary px-4 py-6 sm:px-12 sm:py-10"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && editor) {
            e.preventDefault();
            editor.commands.focus("end");
          }
        }}
      >
        <div
          className="cc-doc-zoom mx-auto"
          style={{ zoom: scale, width: "210mm" }}
        >
          <div
            ref={sheetRef}
            className="cc-doc-sheet"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && editor) {
                e.preventDefault();
                editor.commands.focus("end");
              }
            }}
          >
            {Array.from({ length: pages - 1 }).map((_, i) => (
              <div
                key={i}
                className="cc-doc-guide"
                style={{ top: `${25 + PAGE_CONTENT_MM * (i + 1)}mm` }}
              >
                <span className="hidden lg:inline">Pág. {i + 2}</span>
              </div>
            ))}
            <table className="cc-doc-frame" role="presentation">
              <thead>
                <tr>
                  <td>
                    <div className="cc-doc-pad" />
                  </td>
                </tr>
              </thead>
              <tfoot>
                <tr>
                  <td>
                    <div className="cc-doc-pad" />
                  </td>
                </tr>
              </tfoot>
              <tbody>
                <tr>
                  <td>
                    <EditorContent editor={editor} />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div className="cc-doc-chrome h-16" aria-hidden />
      </div>
    </>
  );
}
