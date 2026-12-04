import { isRemoteSyncEnabled } from "@/lib/supabase/remote";
import { validateDocContent } from "./content";
import { buildExcerpt, buildPreview, sanitizeHtml } from "./html";

export const DEFAULT_DOC_TITLE = "Documento sin título";
export const EMPTY_CONTENT: DocContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

export type DocContent = { type: "doc"; content?: unknown[] } & Record<
  string,
  unknown
>;

export interface DocMeta {
  id: string;
  title: string;
  updatedAt: string;
  createdAt: string;
  wordCount: number;
  favorite: boolean;
  excerpt: string;
  preview: string;
}

export interface DocFull {
  id: string;
  title: string;
  content: DocContent;
  html: string;
  wordCount: number;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export type DocPatch = Partial<
  Pick<DocFull, "title" | "content" | "html" | "wordCount" | "favorite">
>;
export type StorageMode = "remote" | "local";

export const isLocalDocId = (id: string) => id.startsWith("local-");

const INDEX_KEY = "cc-docs-index";
const docKey = (id: string) => `cc-doc:${id}`;
const backupKey = (id: string) => `cc-doc-backup:${id}`;

export class MissingTableError extends Error {}
export class OfflineError extends Error {}
export class HttpError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const newLocalId = () =>
  `local-${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;

function readIndex(): string[] {
  const raw = window.localStorage.getItem(INDEX_KEY);
  if (!raw) return [];
  const rows: unknown = JSON.parse(raw);
  if (!Array.isArray(rows) || !rows.every((x) => typeof x === "string"))
    throw new Error(
      "El índice local de documentos está dañado. Conserva una copia antes de recuperarlo.",
    );
  return rows;
}
function writeIndex(ids: string[]) {
  window.localStorage.setItem(
    INDEX_KEY,
    JSON.stringify(Array.from(new Set(ids))),
  );
}
function localLoad(id: string): DocFull | null {
  try {
    const raw = window.localStorage.getItem(docKey(id));
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<DocFull>;
    const now = new Date().toISOString();
    return {
      id,
      title:
        typeof d.title === "string" && d.title.trim()
          ? d.title
          : DEFAULT_DOC_TITLE,
      content: validateDocContent(d.content),
      html: typeof d.html === "string" ? d.html : "",
      wordCount: typeof d.wordCount === "number" ? d.wordCount : 0,
      favorite: !!d.favorite,
      createdAt: typeof d.createdAt === "string" ? d.createdAt : now,
      updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : now,
    };
  } catch {
    return null;
  }
}
function localWrite(doc: DocFull): boolean {
  const ids = readIndex();
  const previous = window.localStorage.getItem(docKey(doc.id));
  try {
    window.localStorage.setItem(docKey(doc.id), JSON.stringify(doc));
    if (!ids.includes(doc.id)) writeIndex([doc.id, ...ids]);
    return true;
  } catch {
    if (previous === null) window.localStorage.removeItem(docKey(doc.id));
    return false;
  }
}
function localDelete(id: string) {
  const ids = readIndex();
  writeIndex(ids.filter((x) => x !== id));
  window.localStorage.removeItem(docKey(id));
}
function toMeta(d: DocFull): DocMeta {
  const preview = buildPreview(d.html);
  return {
    id: d.id,
    title: d.title,
    updatedAt: d.updatedAt,
    createdAt: d.createdAt,
    wordCount: d.wordCount,
    favorite: d.favorite,
    excerpt: buildExcerpt(preview),
    preview,
  };
}
function localList(): DocMeta[] {
  return readIndex()
    .map(localLoad)
    .filter((d): d is DocFull => !!d)
    .map(toMeta)
    .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
}

export function writeBackup(id: string, patch: DocPatch): boolean {
  try {
    window.localStorage.setItem(
      backupKey(id),
      JSON.stringify({ ...patch, savedAt: new Date().toISOString() }),
    );
    return true;
  } catch {
    return false;
  }
}
export function readBackup(
  id: string,
): (DocPatch & { savedAt: string }) | null {
  try {
    const raw = window.localStorage.getItem(backupKey(id));
    if (!raw) return null;
    const b = JSON.parse(raw);
    if (!b || typeof b.savedAt !== "string") return null;
    if (b.content !== undefined) b.content = validateDocContent(b.content);
    return b;
  } catch {
    return null;
  }
}
export function clearBackup(id: string) {
  try {
    window.localStorage.removeItem(backupKey(id));
  } catch {}
}

export async function listDocs(): Promise<{
  docs: DocMeta[];
  mode: StorageMode;
}> {
  if (!isRemoteSyncEnabled()) {
    return { docs: localList(), mode: "local" };
  }
  const res = await fetch("/api/workspace/documents");
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new HttpError(
      payload.error || "No se pudieron cargar los documentos.",
      res.status,
    );
  }
  const data = (await res.json()) as { docs: DocMeta[] };
  return { docs: data.docs ?? [], mode: "remote" };
}
export async function loadDoc(id: string): Promise<DocFull> {
  if (!isRemoteSyncEnabled() || isLocalDocId(id)) {
    const doc = localLoad(id);
    if (!doc)
      throw new HttpError("Este documento no existe en este navegador.", 404);
    return doc;
  }
  const res = await fetch(`/api/workspace/documents/${encodeURIComponent(id)}`);
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new HttpError(
      payload.error || "No se pudo cargar el documento.",
      res.status,
    );
  }
  const data = (await res.json()) as { doc: DocFull };
  return data.doc;
}
export async function saveDoc(
  id: string,
  patch: DocPatch,
  opts?: { keepalive?: boolean },
): Promise<string> {
  if (!isRemoteSyncEnabled() || isLocalDocId(id)) {
    const cur = await loadDoc(id);
    const next = {
      ...cur,
      ...patch,
      content: validateDocContent(patch.content ?? cur.content),
      html: sanitizeHtml(patch.html ?? cur.html),
      updatedAt: new Date().toISOString(),
    };
    if (!localWrite(next))
      throw new HttpError("No queda espacio para guardar el documento.", 507);
    return next.updatedAt;
  }
  const res = await fetch(`/api/workspace/documents/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
    keepalive: opts?.keepalive,
  });
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new HttpError(
      payload.error || "No se pudo guardar el documento.",
      res.status,
    );
  }
  const data = (await res.json()) as { updatedAt: string };
  return data.updatedAt;
}
export async function createDoc(init?: {
  title?: string;
  content?: DocContent;
  html?: string;
  wordCount?: number;
}): Promise<DocMeta> {
  if (!isRemoteSyncEnabled()) {
    const now = new Date().toISOString();
    const doc: DocFull = {
      id: newLocalId(),
      title: init?.title?.trim() || DEFAULT_DOC_TITLE,
      content: validateDocContent(init?.content ?? EMPTY_CONTENT),
      html: sanitizeHtml(init?.html ?? ""),
      wordCount: init?.wordCount ?? 0,
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };
    if (!localWrite(doc)) throw new Error("No se pudo guardar el documento.");
    return toMeta(doc);
  }
  const res = await fetch("/api/workspace/documents", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(init ?? {}),
  });
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new HttpError(
      payload.error || "No se pudo crear el documento.",
      res.status,
    );
  }
  const data = (await res.json()) as { doc: DocMeta };
  return data.doc;
}
export async function deleteDoc(id: string) {
  clearBackup(id);
  if (!isRemoteSyncEnabled() || isLocalDocId(id)) {
    localDelete(id);
    return;
  }
  const res = await fetch(`/api/workspace/documents/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new HttpError(
      payload.error || "No se pudo eliminar el documento.",
      res.status,
    );
  }
}
