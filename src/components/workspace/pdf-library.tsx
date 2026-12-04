"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Download, FileText, Pencil, Star, Trash2, Upload } from "lucide-react";
import { Button, askConfirm, askText } from "@/components/bc";
import {
  addPdf,
  deletePdf,
  downloadPdf,
  listPdfs,
  loadPdf,
  syncPdfsFromRemote,
  updatePdf,
} from "@/lib/documents/store";
import { PDF_INDEX_KEY, type PdfMeta } from "@/lib/documents/types";
import type { DocItem } from "@/components/documentos/pdf-annotator";
import { Empty, ErrorMessage } from "./ui";

const PdfAnnotator = dynamic(
  () =>
    import("@/components/documentos/pdf-annotator").then(
      (module) => module.PdfAnnotator,
    ),
  { ssr: false },
);

export default function PdfLibrary() {
  const [docs, setDocs] = useState<PdfMeta[]>([]);
  const [active, setActive] = useState<DocItem | null>(null);
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const refresh = useCallback(() => {
    try {
      setDocs(listPdfs());
      setError("");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo leer la biblioteca.",
      );
    }
    setLoading(false);
  }, []);
  useEffect(() => {
    alive.current = true;
    refresh();
    void syncPdfsFromRemote().catch((err: unknown) => {
      if (alive.current) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo sincronizar la biblioteca PDF.",
        );
      }
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key === PDF_INDEX_KEY || event.key === null) refresh();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("cc-pdfs-changed", refresh);
    return () => {
      alive.current = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("cc-pdfs-changed", refresh);
    };
  }, [refresh]);
  useEffect(() => {
    const url = active?.fileUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [active?.fileUrl]);

  const run = async (label: string, operation: () => Promise<void> | void) => {
    setBusy(label);
    setError("");
    try {
      await operation();
    } catch (error) {
      if (alive.current)
        setError(
          error instanceof Error
            ? error.message
            : "No se pudo completar la operación.",
        );
    } finally {
      if (alive.current) setBusy("");
    }
  };
  const open = (id: string) =>
    run(id, async () => {
      const item = await loadPdf(id);
      if (alive.current)
        setActive({
          id,
          title: item.meta.title,
          annotations: item.annotations,
          fileUrl: URL.createObjectURL(item.blob),
        });
    });
  const visible = docs.filter(
    (doc) =>
      (!favorites || doc.favorite) &&
      `${doc.title} ${doc.filename}`
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()),
  );
  const onSaved = useCallback(() => undefined, []);

  return (
    <section aria-label="Biblioteca PDF">
      <div className="cc-toolbar">
        <input
          className="cc-input"
          style={{ maxWidth: 320 }}
          aria-label="Buscar PDF"
          placeholder="Buscar PDF"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button
          variant={favorites ? "primary" : "ghost"}
          leading={<Star size={16} />}
          aria-pressed={favorites}
          onClick={() => setFavorites((value) => !value)}
        >
          Favoritos
        </Button>
        <Button
          variant="primary"
          leading={<Upload size={16} />}
          loading={busy === "upload"}
          disabled={!!busy}
          onClick={() => inputRef.current?.click()}
        >
          Subir PDF
        </Button>
      </div>
      <ErrorMessage text={error} />
      {loading ? (
        <p role="status">Cargando biblioteca…</p>
      ) : docs.length === 0 && !error ? (
        <Empty title="Guarda tus lecturas y anotaciones">
          <Button onClick={() => inputRef.current?.click()} disabled={!!busy}>
            Subir PDF
          </Button>
        </Empty>
      ) : (
        <>
          {!visible.length && (
            <p className="py-8 text-text-muted">
              No hay PDF que coincidan con esta búsqueda.
            </p>
          )}
          <ul>
            {visible.map((doc) => (
              <li key={doc.id} className="cc-list-item">
                <button
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  disabled={!!busy}
                  onClick={() => void open(doc.id)}
                  aria-label={`Abrir PDF ${doc.title}`}
                >
                  <FileText
                    size={24}
                    className="mt-1 shrink-0 text-text-muted"
                  />
                  <span className="min-w-0">
                    <span className="block break-words font-medium">
                      {doc.title}
                    </span>
                    <span className="mt-1 block text-sm text-text-muted">
                      {doc.pageCount}{" "}
                      {doc.pageCount === 1 ? "página" : "páginas"} ·{" "}
                      {Math.max(1, Math.round(doc.size / 1024)).toLocaleString(
                        "es",
                      )}{" "}
                      KB
                    </span>
                  </span>
                </button>
                <div className="cc-actions">
                  <Button
                    variant="ghost"
                    disabled={!!busy}
                    aria-label={`${doc.favorite ? "Quitar de" : "Añadir a"} favoritos ${doc.title}`}
                    onClick={() =>
                      void run(doc.id, () =>
                        updatePdf(doc.id, { favorite: !doc.favorite }),
                      )
                    }
                  >
                    <Star
                      size={18}
                      fill={doc.favorite ? "currentColor" : "none"}
                    />
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={!!busy}
                    aria-label={`Renombrar ${doc.title}`}
                    onClick={() =>
                      void run(doc.id, async () => {
                        const title = await askText({
                          title: "Renombrar PDF",
                          defaultValue: doc.title,
                          confirmLabel: "Guardar título",
                        });
                        if (title !== null) updatePdf(doc.id, { title });
                      })
                    }
                  >
                    <Pencil size={18} />
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={!!busy}
                    aria-label={`Descargar original ${doc.title}`}
                    onClick={() =>
                      void run(doc.id, async () => {
                        const item = await loadPdf(doc.id);
                        downloadPdf(item.blob, item.meta.filename);
                      })
                    }
                  >
                    <Download size={18} />
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={!!busy}
                    aria-label={`Eliminar PDF ${doc.title}`}
                    onClick={() =>
                      void run(doc.id, async () => {
                        if (
                          await askConfirm({
                            title: "¿Eliminar PDF y sus anotaciones?",
                            message: doc.title,
                            danger: true,
                            confirmLabel: "Eliminar PDF",
                          })
                        )
                          await deletePdf(doc.id);
                      })
                    }
                  >
                    <Trash2 size={18} />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        multiple
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (!files.length) return;
          void run("upload", async () => {
            for (const file of files) await addPdf(file);
          });
        }}
      />
      {active && (
        <PdfAnnotator
          key={active.id}
          doc={active}
          onSaved={onSaved}
          onClose={() => setActive(null)}
        />
      )}
    </section>
  );
}
