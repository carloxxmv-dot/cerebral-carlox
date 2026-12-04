"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Plus,
  Trash2,
  Upload,
  ArrowLeft,
  Download,
  FilePenLine,
} from "lucide-react";
import { Button, PageHeader, askConfirm, askText } from "@/components/bc";
import { readLocal, writeLocal, deleteLocal } from "@/lib/local/media";
import { download } from "@/lib/local/store";
import { isRemoteSyncEnabled } from "@/lib/supabase/remote";
import { Empty, ErrorMessage } from "./ui";
import type {
  ExcalidrawInitialDataState,
  ExcalidrawProps,
} from "@excalidraw/excalidraw/types";
import "@excalidraw/excalidraw/index.css";
if (typeof window !== "undefined")
  (
    window as unknown as { EXCALIDRAW_ASSET_PATH: string }
  ).EXCALIDRAW_ASSET_PATH = "/excalidraw/";
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((m) => m.Excalidraw),
  { ssr: false },
);
import { BOARD_INDEX_KEY, createStoredBoard, deleteStoredBoard, parseBoardScene, readBoardIndex, writeBoardIndex, createSceneSaveQueue, type BoardMeta, type BoardScene, type BoardStorage } from "@/lib/boards/store";
export type { BoardMeta } from "@/lib/boards/store";
const storage: BoardStorage = {
  getIndex: () => localStorage.getItem(BOARD_INDEX_KEY),
  setIndex: value => localStorage.setItem(BOARD_INDEX_KEY, value),
  readScene: async (id) => {
    const local = await readLocal<BoardScene>("boards", id);
    if (local !== undefined || !isRemoteSyncEnabled()) return local;
    const res = await fetch(`/api/workspace/boards/${encodeURIComponent(id)}`);
    if (!res.ok) return undefined;
    const data = (await res.json()) as { scene?: BoardScene };
    if (data.scene !== undefined) {
      await writeLocal("boards", id, data.scene);
    }
    return data.scene;
  },
  writeScene: async (id, scene) => {
    await writeLocal("boards", id, scene);
    if (!isRemoteSyncEnabled()) return;
    const res = await fetch(`/api/workspace/boards/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scene }),
    });
    if (res.status === 404) {
      const meta = readBoardIndex(storage).find((item) => item.id === id);
      const createRes = await fetch("/api/workspace/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          title: meta?.title || "Pizarra sin título",
          scene,
        }),
      });
      if (!createRes.ok) {
        throw new Error("No se pudo guardar la pizarra en Supabase.");
      }
      return;
    }
    if (!res.ok) {
      throw new Error("No se pudo guardar la pizarra en Supabase.");
    }
  },
  deleteScene: async (id) => {
    await deleteLocal("boards", id);
    if (!isRemoteSyncEnabled()) return;
    const res = await fetch(`/api/workspace/boards/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      throw new Error("No se pudo eliminar la pizarra de Supabase.");
    }
  },
};

async function createSyncedBoard(
  id: string,
  title: string,
  scene: BoardScene = { elements: [], appState: {}, files: {} },
): Promise<BoardMeta> {
  const board = await createStoredBoard(storage, id, title, scene);
  if (isRemoteSyncEnabled()) {
    const res = await fetch("/api/workspace/boards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: board.id, title: board.title, scene }),
    });
    if (!res.ok) {
      throw new Error("No se pudo registrar la pizarra en Supabase.");
    }
  }
  return board;
}
const BOARD_UI_OPTIONS = {
  canvasActions: {
    loadScene: true,
    saveToActiveFile: false,
    export: { saveFileToDisk: true },
    toggleTheme: true,
  },
} satisfies NonNullable<ExcalidrawProps["UIOptions"]>;
const readIndex = () => readBoardIndex(storage);
const writeIndex = (rows: BoardMeta[]) => writeBoardIndex(storage, rows);
export function BoardEditor({
  board,
  onBack,
  backLabel = "Pizarras",
}: {
  board: BoardMeta;
  onBack: () => void;
  backLabel?: string;
}) {
  const [initial, setInitial] = useState<ExcalidrawInitialDataState | null>(
      null,
    ),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(true),
    [title, setTitle] = useState(board.title);
  const latest = useRef<BoardScene>({ elements: [], appState: {}, files: {} }),
    ready = useRef(false),
    titleDirty = useRef(false),
    rawScene = useRef<unknown>(undefined);
  const queue = useRef<ReturnType<typeof createSceneSaveQueue> | null>(null);
  if (!queue.current) queue.current = createSceneSaveQueue(scene => {
    if (!readIndex().some(item => item.id === board.id)) throw new Error("La pizarra ya no está en el índice. Exporta la edición para conservarla.");
    return storage.writeScene(board.id, scene);
  }, (done, failure) => { setSaved(done); if (failure || !titleDirty.current) setError(failure); });
  useEffect(() => {
    let active = true;
    ready.current = false;
    void storage.readScene(board.id)
      .then((scene) => {
        if (!active) return;
        rawScene.current = scene;
        if (scene === undefined) throw new Error("La escena no está disponible. Se conserva el índice para recuperarla.");
        latest.current = parseBoardScene(scene);
        setInitial({
          ...latest.current,
          appState: { ...latest.current.appState, collaborators: new Map() },
        });
        ready.current = true;
      })
      .catch((e) => { if (active) setError(e.message); });
    return () => {
      active = false;
    };
  }, [board.id]);
  const onSceneChange = useCallback<NonNullable<ExcalidrawProps["onChange"]>>((elements, appState, files) => {
    if (!ready.current) return;
    const scene = {
      elements,
      appState: {
        viewBackgroundColor: appState.viewBackgroundColor,
        scrollX: appState.scrollX,
        scrollY: appState.scrollY,
        zoom: appState.zoom,
        theme: appState.theme,
      },
      files,
    };
    latest.current = scene;
    queue.current?.push(scene);
  }, []);
  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (!queue.current?.dirty && !titleDirty.current) return;
      event.preventDefault(); event.returnValue = "";
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, []);
  const back = async () => {
    try {
      if (!ready.current) { onBack(); return; }
      await queue.current?.flush();
      const rows = readIndex();
      const finalTitle = title.trim() || "Pizarra sin título";
      writeIndex(
        rows.map((b) =>
          b.id === board.id
            ? {
                ...b,
                title: finalTitle,
                updatedAt: new Date().toISOString(),
              }
            : b,
        ),
      );
      if (isRemoteSyncEnabled()) {
        const res = await fetch(`/api/workspace/boards/${encodeURIComponent(board.id)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: finalTitle }),
        });
        if (!res.ok) {
          throw new Error("No se pudo guardar el título en Supabase.");
        }
      }
      titleDirty.current = false;
      onBack();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="cc-board-editor">
      <header className="cc-board-header">
        <Button
          variant="ghost"
          leading={<ArrowLeft size={17} />}
          onClick={() => void back()}
        >
          {backLabel}
        </Button>
        <input
          className="cc-input"
          style={{ width: 260 }}
          aria-label="Título de pizarra"
          value={title}
          disabled={!ready.current}
          maxLength={1000}
          onChange={(e) => {
            setTitle(e.target.value);
            titleDirty.current = true;
            try {
              writeIndex(
                readIndex().map((b) =>
                  b.id === board.id ? { ...b, title: e.target.value.slice(0,1000), updatedAt: new Date().toISOString() } : b,
                ),
              );
              titleDirty.current = false;
            } catch (ex) {
              setError((ex as Error).message);
            }
          }}
        />
        <span className="cc-muted text-sm" role="status">
          {error ? "Error al guardar" : !initial ? "Cargando…" : saved ? (isRemoteSyncEnabled() ? "Guardado en Supabase" : "Guardado local") : "Guardando…"}
        </span>
        <Button
          leading={<Download size={16} />}
          disabled={rawScene.current === undefined}
          onClick={() =>
            download(
              JSON.stringify(ready.current ? {
                type: "excalidraw",
                version: 2,
                source: "cerebral-carlos",
                ...latest.current,
              } : rawScene.current),
              `${title.replace(/[^\p{L}\p{N}-]/gu, "-")}.excalidraw`,
            )
          }
        >
          {ready.current ? "Exportar pizarra" : "Exportar escena original"}
        </Button>
        {error && ready.current && <Button onClick={() => {
          try {
            writeIndex(readIndex().map(item => item.id === board.id ? { ...item, title: title.trim() || "Pizarra sin título" } : item));
            titleDirty.current = false;
            queue.current?.push(latest.current);
          } catch (error) { setError((error as Error).message); }
        }}>Reintentar guardado</Button>}
      </header>
      <ErrorMessage text={error} />
      <div className="cc-board-canvas">
        {initial && (
          <Excalidraw
            initialData={initial}
            langCode="es-ES"
            onChange={onSceneChange}
            UIOptions={BOARD_UI_OPTIONS}
          />
        )}
      </div>
    </div>
  );
}
export default function BoardsPage() {
  const [boards, setBoards] = useState<BoardMeta[]>([]),
    [active, setActive] = useState<BoardMeta | null>(null),
    [error, setError] = useState(""),
    [blocked, setBlocked] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const refresh = () => {
    try {
      setBoards(readIndex());
      setBlocked(false);
    } catch (error) {
      setBlocked(true);
      setError((error as Error).message);
    }
  };
  useEffect(() => {
    refresh();
    if (!isRemoteSyncEnabled()) return;
    let active = true;
    void fetch("/api/workspace/boards")
      .then(async (res) => {
        if (!res.ok) throw new Error("No se pudieron cargar las pizarras desde Supabase.");
        const data = (await res.json()) as { boards?: BoardMeta[] };
        if (!active) return;
        const remote = data.boards ?? [];
        const local = readIndex();
        const merged = remote.length > 0 ? remote : local;
        if (remote.length === 0 && local.length > 0) {
          for (const item of local) {
            const scene = await readLocal<BoardScene>("boards", item.id);
            await fetch("/api/workspace/boards", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: item.id,
                title: item.title,
                scene: scene ?? { elements: [], appState: {}, files: {} },
              }),
            });
          }
        } else {
          writeIndex(merged);
        }
        if (active) refresh();
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Error al sincronizar pizarras.");
        }
      });
    return () => {
      active = false;
    };
  }, []);
  const create = async () => {
    if (blocked) return;
    const title = await askText({
      title: "Nueva pizarra",
      placeholder: "Nombre de la pizarra",
      confirmLabel: "Crear pizarra",
    });
    if (title === null) return;
    try {
      const b = await createSyncedBoard(crypto.randomUUID(), title);
      refresh();
      setActive(b);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <>
      <PageHeader
        display
        title="Pizarras"
        actions={
          <>
            <Button
              leading={<Upload size={16} />}
              disabled={blocked}
              onClick={() => file.current?.click()}
            >
              Importar pizarra
            </Button>
            <Button
              variant="primary"
              leading={<Plus size={16} />}
              disabled={blocked}
              onClick={() => void create()}
            >
              Nueva pizarra
            </Button>
          </>
        }
      />
      <ErrorMessage text={error} />
      {blocked && <Button leading={<Download size={16} />} onClick={() => download(localStorage.getItem(BOARD_INDEX_KEY) ?? '', 'indice-pizarras-original.json')}>Descargar índice original</Button>}
      {blocked ? null : !boards.length ? (
        <Empty title="Dibuja tu próximo proyecto">
          <Button onClick={() => void create()}>Crear pizarra</Button>
        </Empty>
      ) : (
        <div className="cc-panel">
          {boards.map((b) => (
            <div className="cc-list-item" key={b.id}>
              <button className="text-left" onClick={() => setActive(b)}>
                <h2>{b.title}</h2>
                <p>{new Date(b.updatedAt).toLocaleDateString("es")}</p>
              </button>
              <div className="cc-actions">
                <Button
                  leading={<FilePenLine size={16} />}
                  onClick={() => setActive(b)}
                >
                  Abrir pizarra
                </Button>
                <Button
                  variant="ghost"
                  aria-label={`Eliminar ${b.title}`}
                  onClick={async () => {
                    if (
                      await askConfirm({
                        title: "¿Eliminar pizarra?",
                        message: b.title,
                        danger: true,
                        confirmLabel: "Eliminar",
                      })
                    ) {
                      try {
                        await deleteStoredBoard(storage, b.id);
                        refresh();
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }
                  }}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <input
        hidden
        ref={file}
        type="file"
        accept=".excalidraw,.json"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f || blocked) return;
          try {
            if (f.size > 50 * 1024 * 1024)
              throw new Error("La pizarra supera 50 MB.");
            const value = JSON.parse(await f.text());
            if (!value || value.type !== "excalidraw") throw new Error("Selecciona un archivo Excalidraw válido.");
            const scene = parseBoardScene(value);
            const b = await createSyncedBoard(crypto.randomUUID(), f.name.replace(/\.[^.]+$/, ""), scene);
            refresh();
            setActive(b);
          } catch (ex) {
            setError((ex as Error).message);
          }
          e.target.value = "";
        }}
      />
      {active && (
        <BoardEditor
          key={active.id}
          board={active}
          onBack={() => {
            setActive(null);
            refresh();
          }}
        />
      )}
    </>
  );
}

export async function createLinkedBoard(
  id: string,
  title: string,
): Promise<BoardMeta> {
  return createSyncedBoard(id, title);
}
