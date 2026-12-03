export const VIDEO_STORAGE_KEY = "cc-youtube-v1";

export interface SavedVideo {
  id: string;
  title: string;
  url: string;
  tags: string[];
  notes: string;
  favorite: boolean;
  createdAt: string;
  notesDoc?: VideoNoteNode;
  positionSeconds?: number;
  durationSeconds?: number;
  boardId?: string;
  notesMode?: "notes" | "board";
}

export interface VideoNoteNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: VideoNoteNode[];
}

export function validNoteHref(value: string): boolean {
  if (/^#t=\d{1,8}$/.test(value)) return true;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}

export function decodeNotesDoc(value: unknown): VideoNoteNode {
  let count = 0;
  const allowedNodes = new Set(["doc", "paragraph", "text", "heading", "bulletList", "orderedList", "listItem", "taskList", "taskItem", "blockquote", "codeBlock", "hardBreak", "horizontalRule"]);
  const allowedMarks = new Set(["bold", "italic", "strike", "code", "underline", "highlight", "link"]);
  const decode = (input: unknown, depth: number): VideoNoteNode => {
    if (++count > 20000 || depth > 30 || !input || typeof input !== "object") throw new Error("Las notas no tienen un formato válido.");
    const node = input as Record<string, unknown>;
    if (typeof node.type !== "string" || !allowedNodes.has(node.type)) throw new Error("Tipo de nota no admitido.");
    const result: VideoNoteNode = { type: node.type };
    if (node.text !== undefined) {
      if (typeof node.text !== "string" || node.type !== "text") throw new Error("Texto de nota inválido.");
      result.text = node.text;
    }
    if (node.attrs !== undefined) {
      if (!node.attrs || typeof node.attrs !== "object" || Array.isArray(node.attrs)) throw new Error("Atributos de nota inválidos.");
      const attrs = node.attrs as Record<string, unknown>;
      if (node.type === "heading") {
        if (![1, 2, 3].includes(Number(attrs.level))) throw new Error("Nivel de título inválido.");
        result.attrs = { level: Number(attrs.level) };
      } else if (node.type === "taskItem") result.attrs = { checked: attrs.checked === true };
      else if (node.type === "orderedList") result.attrs = { start: typeof attrs.start === "number" && Number.isInteger(attrs.start) && attrs.start > 0 ? attrs.start : 1 };
      else if (node.type === "codeBlock") result.attrs = { language: typeof attrs.language === "string" ? attrs.language.slice(0, 40) : null };
    }
    if (node.content !== undefined) {
      if (!Array.isArray(node.content)) throw new Error("Contenido de nota inválido.");
      result.content = node.content.map((child) => decode(child, depth + 1));
    }
    if (node.marks !== undefined) {
      if (!Array.isArray(node.marks)) throw new Error("Formato de texto inválido.");
      result.marks = node.marks.map((item: unknown) => {
        if (!item || typeof item !== "object") throw new Error("Formato de texto inválido.");
        const mark = item as Record<string, unknown>;
        if (typeof mark.type !== "string" || !allowedMarks.has(mark.type)) throw new Error("Formato de texto desconocido.");
        if (mark.type === "link") {
          const attrs = mark.attrs as Record<string, unknown> | undefined;
          if (typeof attrs?.href !== "string" || !validNoteHref(attrs.href)) throw new Error("Enlace de nota inválido.");
          return { type: "link", attrs: { href: attrs.href, target: null, rel: "noopener noreferrer" } };
        }
        return { type: mark.type };
      });
    }
    const children = result.content ?? [];
    const inline = new Set(["text", "hardBreak"]);
    const blocks = new Set(["paragraph", "heading", "bulletList", "orderedList", "taskList", "blockquote", "codeBlock", "horizontalRule"]);
    if (result.type === "text" && (!result.text || children.length)) throw new Error("Texto de nota vacío o mal formado.");
    if (["paragraph", "heading"].includes(result.type) && children.some((child) => !inline.has(child.type))) throw new Error("Párrafo de nota inválido.");
    if (["doc", "blockquote"].includes(result.type) && (!children.length || children.some((child) => !blocks.has(child.type)))) throw new Error("Bloques de notas inválidos.");
    if (["bulletList", "orderedList", "taskList"].includes(result.type)) {
      const itemType = result.type === "taskList" ? "taskItem" : "listItem";
      if (!children.length || children.some((child) => child.type !== itemType)) throw new Error("Lista de notas inválida.");
    }
    if (["listItem", "taskItem"].includes(result.type) && (children[0]?.type !== "paragraph" || children.some((child) => !blocks.has(child.type)))) throw new Error("Elemento de lista inválido.");
    if (result.type === "codeBlock" && children.some((child) => child.type !== "text" || child.marks?.length)) throw new Error("Bloque de código inválido.");
    if (["hardBreak", "horizontalRule"].includes(result.type) && children.length) throw new Error("Separador de notas inválido.");
    return result;
  };
  const doc = decode(value, 0);
  if (doc.type !== "doc" || JSON.stringify(doc).length > 2_000_000) throw new Error("Las notas superan el formato o tamaño permitido.");
  return doc;
}

export function notesDocument(video: Pick<SavedVideo, "notes" | "notesDoc">): VideoNoteNode {
  return video.notesDoc ?? { type: "doc", content: video.notes.split("\n").map((line) => ({ type: "paragraph", ...(line ? { content: [{ type: "text", text: line }] } : {}) })) };
}

export function videoClock(seconds: number): string {
  const value = Math.max(0, Math.floor(seconds));
  return value >= 3600 ? `${Math.floor(value / 3600)}:${String(Math.floor(value / 60) % 60).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}` : `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

export function videoMarks(doc: VideoNoteNode): { seconds: number; label: string }[] {
  const marks: { seconds: number; label: string }[] = [];
  const seen = new Set<number>();
  const visit = (node: VideoNoteNode) => {
    if (node.type === "paragraph") {
      for (const child of node.content ?? []) {
        const href = child.marks?.find((mark) => mark.type === "link")?.attrs?.href;
        const match = typeof href === "string" ? href.match(/^#t=(\d+)$/) : null;
        if (match) {
          const seconds = Number(match[1]);
          if (!seen.has(seconds)) {
            seen.add(seconds);
            marks.push({ seconds, label: (node.content ?? []).filter((item) => item !== child).map((item) => item.text ?? "").join("").trim() });
          }
        }
      }
    }
    node.content?.forEach(visit);
  };
  visit(doc);
  return marks.sort((a, b) => a.seconds - b.seconds);
}

export class ConcurrentVideoChangeError extends Error {}

export function writeVideos(storage: Pick<Storage, "getItem" | "setItem">, expectedRaw: string | null, videos: SavedVideo[]): string {
  if (storage.getItem(VIDEO_STORAGE_KEY) !== expectedRaw) throw new ConcurrentVideoChangeError("La biblioteca ha cambiado en otra pestaña.");
  const raw = JSON.stringify(decodeVideos(JSON.stringify(videos)));
  storage.setItem(VIDEO_STORAGE_KEY, raw);
  return raw;
}

export function parseYouTubeId(value: string): string | null {
  const raw = value.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) return null;
    const host = url.hostname.toLowerCase();
    const segments = url.pathname.split("/").filter(Boolean);
    let id: string | null = null;
    if (host === "youtu.be" && segments.length === 1) id = segments[0];
    if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else if (["shorts", "live", "embed"].includes(segments[0]) && segments.length === 2) id = segments[1];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function normalizeTags(value: string): string[] {
  const seen = new Set<string>();
  return value.split(",").map((tag) => tag.trim()).filter((tag) => {
    const key = tag.toLocaleLowerCase("es");
    if (!tag || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function decodeVideos(raw: string | null): SavedVideo[] {
  if (raw === null) return [];
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data)) throw new Error("El archivo de vídeos no tiene el formato esperado.");
  const ids = new Set<string>();
  return data.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("Hay un vídeo que no se puede leer.");
    const row = item as Record<string, unknown>;
    if (typeof row.id !== "string" || parseYouTubeId(row.id) !== row.id || ids.has(row.id)
      || typeof row.title !== "string" || !row.title.trim() || row.title.length > 200
      || typeof row.url !== "string" || parseYouTubeId(row.url) !== row.id
      || !Array.isArray(row.tags) || row.tags.some((tag) => typeof tag !== "string" || tag.length > 60) || row.tags.length > 30
      || typeof row.notes !== "string" || row.notes.length > 100_000
      || typeof row.favorite !== "boolean" || typeof row.createdAt !== "string" || !Number.isFinite(Date.parse(row.createdAt))) {
      throw new Error("Hay un vídeo que no se puede leer. Conserva una copia antes de repararlo.");
    }
    ids.add(row.id);
    if ((row.positionSeconds !== undefined && (typeof row.positionSeconds !== "number" || !Number.isFinite(row.positionSeconds) || row.positionSeconds < 0))
      || (row.durationSeconds !== undefined && (typeof row.durationSeconds !== "number" || !Number.isFinite(row.durationSeconds) || row.durationSeconds < 0))
      || (row.boardId !== undefined && (typeof row.boardId !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(row.boardId)))
      || (row.notesMode !== undefined && row.notesMode !== "notes" && row.notesMode !== "board")) throw new Error("Los datos adicionales del vídeo no son válidos.");
    return {
      id: row.id,
      title: row.title,
      url: `https://www.youtube.com/watch?v=${row.id}`,
      tags: normalizeTags((row.tags as string[]).join(",")),
      notes: row.notes,
      favorite: row.favorite,
      createdAt: row.createdAt,
      ...(row.notesDoc !== undefined ? { notesDoc: decodeNotesDoc(row.notesDoc) } : {}),
      ...(typeof row.positionSeconds === "number" ? { positionSeconds: row.positionSeconds } : {}),
      ...(typeof row.durationSeconds === "number" ? { durationSeconds: row.durationSeconds } : {}),
      ...(typeof row.boardId === "string" ? { boardId: row.boardId } : {}),
      ...(row.notesMode === "notes" || row.notesMode === "board" ? { notesMode: row.notesMode } : {}),
    };
  });
}

export function filterVideos(videos: SavedVideo[], query: string, tag: string, favorites: boolean, withNotes: boolean): SavedVideo[] {
  const search = query.trim().toLocaleLowerCase("es");
  return videos.filter((video) => (!favorites || video.favorite)
    && (!withNotes || Boolean(video.notes.trim()))
    && (!tag || video.tags.some((item) => item.toLocaleLowerCase("es") === tag.toLocaleLowerCase("es")))
    && (!search || [video.title, video.notes, ...video.tags].join(" ").toLocaleLowerCase("es").includes(search)));
}
