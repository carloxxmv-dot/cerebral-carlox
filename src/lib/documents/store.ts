import { deleteLocal, readLocal, writeLocal } from "@/lib/local/media";
import {
  getClientOrganizationId,
  isRemoteSyncEnabled,
  uploadBlobToStorage,
} from "@/lib/supabase/remote";
import { loadPdfEngine, pdfOptions } from "./pdf";
import {
  PDF_INDEX_KEY,
  parsePdfIndex,
  validatePdfFile,
  type Annotations,
  type PdfMeta,
} from "./types";

const fileKey = (id: string) => `pdf:file:${id}`;
const annotationKey = (id: string) => `pdf:annotations:${id}`;

export function listPdfs(): PdfMeta[] {
  const raw = localStorage.getItem(PDF_INDEX_KEY);
  return raw ? parsePdfIndex(JSON.parse(raw)) : [];
}

function writeIndex(items: PdfMeta[]) {
  try {
    localStorage.setItem(PDF_INDEX_KEY, JSON.stringify(items));
  } catch {
    throw new Error(
      "No se pudo guardar el catálogo PDF. Libera espacio del navegador.",
    );
  }
  window.dispatchEvent(new Event("cc-pdfs-changed"));
}

export async function syncPdfsFromRemote(): Promise<PdfMeta[]> {
  if (!isRemoteSyncEnabled()) return listPdfs();
  const res = await fetch("/api/workspace/pdfs");
  if (!res.ok) {
    throw new Error("No se pudo cargar la biblioteca PDF desde Supabase.");
  }
  const data = (await res.json()) as { pdfs?: PdfMeta[] };
  const items = parsePdfIndex(data.pdfs ?? []);
  writeIndex(items);
  return items;
}

export async function addPdf(file: File): Promise<PdfMeta> {
  await validatePdfFile(file);
  listPdfs();
  const pdfjs = await loadPdfEngine();
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    ...pdfOptions,
  });
  let pageCount: number;
  try {
    const pdf = await task.promise;
    pageCount = pdf.numPages;
  } catch {
    throw new Error(
      "No se pudo abrir el PDF. Comprueba que no esté dañado ni protegido con contraseña.",
    );
  } finally {
    await task.destroy();
  }
  const id = crypto.randomUUID();
  const title = file.name.replace(/\.pdf$/i, "") || "Documento";
  const now = new Date().toISOString();
  let item: PdfMeta = {
    id,
    title,
    filename: file.name,
    size: file.size,
    pageCount,
    favorite: false,
    createdAt: now,
    updatedAt: now,
  };

  await writeLocal("files", fileKey(item.id), file);

  if (isRemoteSyncEnabled()) {
    const orgId = await getClientOrganizationId();
    if (!orgId) {
      await deleteLocal("files", fileKey(item.id));
      throw new Error("No se pudo verificar tu organización en Supabase.");
    }
    const objectKey = `${orgId}/pdfs/${id}.pdf`;
    try {
      await uploadBlobToStorage(objectKey, file);
      const res = await fetch("/api/workspace/pdfs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          title,
          filename: file.name,
          size: file.size,
          pageCount,
          objectKey,
        }),
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          payload.error || "No se pudo guardar el PDF en Supabase.",
        );
      }
      const created = (await res.json()) as { pdf: PdfMeta };
      item = created.pdf;
    } catch (error) {
      await deleteLocal("files", fileKey(item.id));
      throw error;
    }
  }

  try {
    writeIndex([item, ...listPdfs()]);
  } catch (error) {
    await deleteLocal("files", fileKey(item.id));
    throw error;
  }
  return item;
}

export function updatePdf(
  id: string,
  patch: Partial<Pick<PdfMeta, "title" | "favorite">>,
) {
  const docs = listPdfs();
  if (!docs.some((item) => item.id === id))
    throw new Error("Este PDF ya no está en la biblioteca.");
  if (patch.title !== undefined && !patch.title.trim())
    throw new Error("El título no puede estar vacío.");
  writeIndex(
    docs.map((item) =>
      item.id === id
        ? {
            ...item,
            ...patch,
            title: patch.title?.trim() ?? item.title,
            updatedAt: new Date().toISOString(),
          }
        : item,
    ),
  );
  if (isRemoteSyncEnabled()) {
    void fetch(`/api/workspace/pdfs/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch((err: unknown) => {
      console.warn("No se pudo sincronizar el cambio del PDF:", err);
    });
  }
}

export async function loadPdf(id: string) {
  const meta = listPdfs().find((item) => item.id === id);
  if (!meta) throw new Error("Este PDF ya no está en la biblioteca.");
  let blob = await readLocal<Blob>("files", fileKey(id));
  let annotations =
    (await readLocal<Annotations>("boards", annotationKey(id))) ?? {};

  if ((!blob || Object.keys(annotations).length === 0) && isRemoteSyncEnabled()) {
    const res = await fetch(`/api/workspace/pdfs/${encodeURIComponent(id)}`);
    if (res.ok) {
      const data = (await res.json()) as {
        annotations?: Annotations;
        signedUrl?: string | null;
      };
      if (data.annotations) {
        annotations = data.annotations;
        await writeLocal("boards", annotationKey(id), annotations);
      }
      if (!blob && data.signedUrl) {
        const fileRes = await fetch(data.signedUrl);
        if (fileRes.ok) {
          blob = await fileRes.blob();
          await writeLocal("files", fileKey(id), blob);
        }
      }
    }
  }

  if (!blob)
    throw new Error("El archivo PDF no está disponible en este navegador.");
  return { meta, blob, annotations };
}

export async function savePdfAnnotations(id: string, annotations: Annotations) {
  if (!listPdfs().some((item) => item.id === id))
    throw new Error("El PDF fue eliminado en otra pestaña.");
  await writeLocal("boards", annotationKey(id), annotations);
  if (isRemoteSyncEnabled()) {
    const res = await fetch(`/api/workspace/pdfs/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ annotations }),
    });
    if (!res.ok) {
      throw new Error("No se pudieron guardar las anotaciones en Supabase.");
    }
  }
}

export async function deletePdf(id: string) {
  const docs = listPdfs();
  writeIndex(docs.filter((item) => item.id !== id));
  await Promise.all([
    deleteLocal("files", fileKey(id)),
    deleteLocal("boards", annotationKey(id)),
  ]);
  if (isRemoteSyncEnabled()) {
    const res = await fetch(`/api/workspace/pdfs/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      throw new Error("No se pudo eliminar el PDF de Supabase.");
    }
  }
}

export function downloadPdf(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
