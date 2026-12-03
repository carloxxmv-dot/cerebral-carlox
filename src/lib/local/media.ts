export interface LocalMedia {
  id: string;
  name: string;
  type: string;
  blob: Blob;
  createdAt: string;
}
const DB = "cc-media-v1";
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("files");
      r.result.createObjectStore("boards");
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () =>
      reject(new Error("No se pudo abrir el almacenamiento local."));
  });
}
export async function readLocal<T>(
  store: "files" | "boards",
  key: string,
): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly"),
      r = tx.objectStore(store).get(key);
    r.onsuccess = () => resolve(r.result as T | undefined);
    r.onerror = () => reject(r.error);
    tx.oncomplete = () => db.close();
  });
}
export async function writeLocal<T>(
  store: "files" | "boards",
  key: string,
  value: T,
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).put(value, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(
        new Error("No se pudo guardar. Comprueba el espacio del navegador."),
      );
    };
  });
}
export async function deleteLocal(
  store: "files" | "boards",
  key: string,
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
export async function saveMedia(file: File): Promise<string> {
  if (!/^(image|video|audio)\//.test(file.type))
    throw new Error("Elige una imagen, vídeo o audio.");
  if (file.size > 250 * 1024 * 1024)
    throw new Error("El archivo supera 250 MB.");
  const id = crypto.randomUUID();
  await writeLocal("files", id, {
    id,
    name: file.name,
    type: file.type,
    blob: file,
    createdAt: new Date().toISOString(),
  } satisfies LocalMedia);
  return id;
}
