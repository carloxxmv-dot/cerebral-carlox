import assert from "node:assert/strict";
import { test } from "node:test";
import { draftAssetsForDocument, loadDraft, parseDraft, restoreDraftAssets, saveDraft, type Draft } from "../src/components/stories/draft-store";
import { emptyStory } from "../src/components/stories/types";

const original: Draft = {
  doc: { ...emptyStory(), elements: [
    { id: "photo", kind: "photo", asset: "image", shape: "rect", x: 0, y: 0, scale: 1, rotation: 0 },
    { id: "video", kind: "photo", asset: "codec", shape: "rect", x: 0, y: 0, scale: 1, rotation: 0 },
  ] },
  assets: [{ key: "image", kind: "image", blob: new Blob(["original-image"], { type: "image/png" }) }, { key: "codec", kind: "video", blob: new Blob(["unsupported-original-video"], { type: "video/mp4" }) }],
  savedAt: 123,
};

test("fallar al decodificar un archivo no devuelve una recuperación parcial ni altera los originales", async () => {
  const released: string[] = [];
  await assert.rejects(restoreDraftAssets(original, async asset => {
    if (asset.key === "codec") throw new Error("Códec incompatible");
    return asset.key;
  }, asset => released.push(asset)), /Códec incompatible/);
  assert.deepEqual(released, ["image"]);
  assert.equal(original.assets.length, 2);
  assert.equal(await original.assets[1].blob.text(), "unsupported-original-video");
  assert.equal(original.savedAt, 123);
});

test("reintentar una recuperación fallida devuelve todos los archivos", async () => {
  const restored = await restoreDraftAssets(original, async asset => asset.blob, () => undefined);
  assert.equal(restored.size, 2);
  assert.equal(await restored.get("codec")?.text(), "unsupported-original-video");
});

test("guardar con una referencia ausente falla antes de abrir o sobrescribir IndexedDB", async () => {
  assert.throws(() => draftAssetsForDocument(original.doc, original.assets.slice(0, 1)), /Falta un archivo/);
  await assert.rejects(saveDraft({ ...original, assets: original.assets.slice(0, 1) }), /Falta un archivo/);
  assert.equal(parseDraft(original), original);
});

async function fakeRead(mode: "absent" | "read-error" | "open-error", action: () => Promise<void>) {
  const before = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  const request: { onsuccess?: () => void; onerror?: () => void; result?: unknown; error?: Error } = {};
  const tx: { oncomplete?: () => void; onerror?: () => void; onabort?: () => void; objectStore: () => { get: () => typeof request } } = { objectStore: () => ({ get: () => request }) };
  const db = { close: () => undefined, transaction: () => {
    queueMicrotask(() => { if (mode === "read-error") request.onerror?.(); else tx.oncomplete?.(); });
    return tx;
  } };
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: { open: () => {
    const opening: { onsuccess?: () => void; onerror?: () => void; result: typeof db; error: Error } = { result: db, error: new Error("Open denied") };
    queueMicrotask(() => { if (mode === "open-error") opening.onerror?.(); else opening.onsuccess?.(); });
    return opening;
  } } });
  try { await action(); }
  finally { if (before) Object.defineProperty(globalThis, "indexedDB", before); else Reflect.deleteProperty(globalThis, "indexedDB"); }
}

test("la ausencia de borrador es null; los errores de lectura y apertura se propagan", async () => {
  await fakeRead("absent", async () => { assert.equal(await loadDraft(), null); });
  await fakeRead("read-error", async () => { await assert.rejects(loadDraft(), /No se pudo leer/); });
  await fakeRead("open-error", async () => { await assert.rejects(loadDraft(), /Open denied/); });
});
