import {
  getClientOrganizationId,
  isRemoteSyncEnabled,
  uploadBlobToStorage,
} from "@/lib/supabase/remote";

export interface LocalMedia {
  id: string;
  name: string;
  type: string;
  blob: Blob;
  createdAt: string;
}
const DB = "cc-media-v1";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

async function readIdb<T>(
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

export async function readLocal<T>(
  store: "files" | "boards",
  key: string,
): Promise<T | undefined> {
  const local = await readIdb<T>(store, key);
  if (local !== undefined) return local;

  if (store === "files" && isRemoteSyncEnabled() && UUID_RE.test(key)) {
    try {
      const res = await fetch(`/api/workspace/media/${key}`);
      if (!res.ok) return undefined;
      const info = (await res.json()) as {
        id: string;
        name: string;
        type: string;
        createdAt: string;
        signedUrl: string;
      };
      const fileRes = await fetch(info.signedUrl);
      if (!fileRes.ok) return undefined;
      const blob = await fileRes.blob();
      const media: LocalMedia = {
        id: info.id,
        name: info.name,
        type: info.type || blob.type,
        blob,
        createdAt: info.createdAt,
      };
      await writeLocal("files", key, media);
      return media as T;
    } catch (err) {
      console.warn("No se pudo recuperar el archivo desde Supabase:", err);
    }
  }

  return undefined;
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
  const createdAt = new Date().toISOString();
  await writeLocal("files", id, {
    id,
    name: file.name,
    type: file.type,
    blob: file,
    createdAt,
  } satisfies LocalMedia);

  if (isRemoteSyncEnabled()) {
    const orgId = await getClientOrganizationId();
    if (!orgId) {
      throw new Error("No se pudo verificar tu organización en Supabase.");
    }
    const objectKey = `${orgId}/files/${id}`;
    await uploadBlobToStorage(objectKey, file);
    const res = await fetch("/api/workspace/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        objectKey,
        filename: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      }),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      throw new Error(
        payload.error || "No se pudo registrar el archivo en Supabase.",
      );
    }
  }

  return id;
}
