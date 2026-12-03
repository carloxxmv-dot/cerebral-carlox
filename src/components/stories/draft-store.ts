"use client";

import type { StoryDoc } from "./types";


export interface DraftAsset { key: string; kind: "image" | "video"; blob: Blob }
export interface Draft { doc: StoryDoc; assets: DraftAsset[]; savedAt: number }

const DB = "cc-stories-builder";
const STORE = "drafts";
const KEY = "current";

export function draftAssetsForDocument(doc: StoryDoc, assets: DraftAsset[]): DraftAsset[] {
  const used = new Set<string>();
  if (doc.bg.kind === "media") used.add(doc.bg.asset);
  for (const element of doc.elements) if (element.kind === "photo") used.add(element.asset);
  const byKey = new Map(assets.map(asset => [asset.key, asset]));
  return Array.from(used, key => {
    const asset = byKey.get(key);
    if (!asset) throw new Error("Falta un archivo de la historia. El borrador original se conserva; reintenta recuperarlo antes de guardar.");
    return asset;
  });
}

export function parseDraft(value: unknown): Draft {
  if (!value || typeof value !== "object") throw new Error("El borrador guardado no se puede leer. Conserva sus archivos antes de descartarlo.");
  const draft = value as Draft;
  if (!draft.doc || draft.doc.v !== 1 || !draft.doc.bg || !["gradient", "media"].includes(draft.doc.bg.kind)
    || !Array.isArray(draft.doc.elements) || draft.doc.elements.some(element => !element || typeof element !== "object")
    || !Array.isArray(draft.doc.strokes) || !Array.isArray(draft.assets) || !Number.isFinite(draft.savedAt)
    || draft.assets.some(asset => !asset || typeof asset.key !== "string" || !["image", "video"].includes(asset.kind) || !(asset.blob instanceof Blob))
    || new Set(draft.assets.map(asset => asset.key)).size !== draft.assets.length) throw new Error("El borrador guardado tiene un formato incompleto. No se ha modificado.");
  draftAssetsForDocument(draft.doc, draft.assets);
  return draft;
}

export async function restoreDraftAssets<T>(draft: Draft, load: (asset: DraftAsset) => Promise<T>, release: (asset: T) => void): Promise<Map<string, T>> {
  const restored = new Map<string, T>();
  try {
    parseDraft(draft);
    for (const asset of draft.assets) restored.set(asset.key, await load(asset));
    return restored;
  } catch (error) {
    restored.forEach(release);
    throw error;
  }
}

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error("Otra pestaña bloquea el almacenamiento de Stories. Ciérrala y reintenta."));
  });
}

export async function loadDraft(): Promise<Draft | null> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(KEY);
    tx.oncomplete = () => {
      db.close();
      try { resolve(request.result === undefined ? null : parseDraft(request.result)); }
      catch (error) { reject(error); }
    };
    const fail = () => { db.close(); reject(new Error("No se pudo leer el borrador de Stories. Revisa el almacenamiento del navegador y reintenta. No se ha modificado.")); };
    request.onerror = fail;
    tx.onerror = fail;
    tx.onabort = fail;
  });
}

export async function saveDraft(d: Draft | null): Promise<void> {
 if (d) parseDraft(d);
 const db = await open();
 return new Promise<void>((resolve, reject) => {
  const tx = db.transaction(STORE, 'readwrite');
  if (d) tx.objectStore(STORE).put(d, KEY); else tx.objectStore(STORE).delete(KEY);
  tx.oncomplete = () => { db.close(); resolve(); };
  tx.onerror = () => { db.close(); reject(new Error('No se pudo guardar la historia. Descárgala antes de salir.')); };
  tx.onabort = () => { db.close(); reject(new Error('Se interrumpió el guardado de la historia. Reintenta o descarga una copia antes de salir.')); };
 });
}
