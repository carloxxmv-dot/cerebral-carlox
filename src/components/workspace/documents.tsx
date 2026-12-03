"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Plus, Trash2, Star, Upload, Download } from "lucide-react";
import { Button, PageHeader, askConfirm, askText } from "@/components/bc";
import {
  createDoc,
  deleteDoc,
  listDocs,
  loadDoc,
  saveDoc,
  type DocMeta,
} from "@/components/docs/store";
import { sanitizeHtml } from "@/components/docs/html";
import { DocThumbnail } from "@/components/docs/doc-thumbnail";
import { download } from "@/lib/local/store";
import { Empty, ErrorMessage } from "./ui";
const PdfLibrary = dynamic(() => import("./pdf-library"), { ssr: false });
const DocEditor = dynamic(
  () => import("@/components/docs/doc-editor").then((m) => m.DocEditor),
  { ssr: false },
);
export default function DocumentsPage() {
  const [tab, setTab] = useState<"editor" | "pdf">("editor");
  const [docs, setDocs] = useState<DocMeta[]>([]),
    [active, setActive] = useState(""),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [favorites, setFavorites] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const refresh = useCallback(() => {
    void listDocs()
      .then((r) => setDocs(r.docs))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(refresh, [refresh]);
  const create = async () => {
    const title = await askText({
      title: "Nuevo documento",
      placeholder: "Título",
      confirmLabel: "Crear documento",
    });
    if (title === null) return;
    try {
      const d = await createDoc({ title });
      setActive(d.id);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <>
      <PageHeader
        display
        title="Documentos"
        actions={
          <>
            <Button
              leading={<Upload size={16} />}
              onClick={() => file.current?.click()}
            >
              Importar
            </Button>
            <Button
              variant="primary"
              leading={<Plus size={16} />}
              onClick={() => void create()}
            >
              Nuevo documento
            </Button>
          </>
        }
      />
      <div className="cc-tabs mb-6">
        <button
          className={tab === "editor" ? "active" : ""}
          onClick={() => setTab("editor")}
        >
          Mis documentos
        </button>
        <button
          className={tab === "pdf" ? "active" : ""}
          onClick={() => setTab("pdf")}
        >
          Biblioteca PDF
        </button>
      </div>
      {tab === "pdf" ? (
        <PdfLibrary />
      ) : (
        <>
          <div className="cc-toolbar">
            <input
              aria-label="Buscar documentos"
              className="cc-input"
              style={{ maxWidth: 320 }}
              placeholder="Buscar documento"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Button
              variant={favorites ? "primary" : "ghost"}
              leading={<Star size={16} />}
              onClick={() => setFavorites(!favorites)}
            >
              Favoritos
            </Button>
          </div>
          <ErrorMessage text={error} />
          <div className="cc-doc-grid">
            {docs
              .filter(
                (d) =>
                  (!favorites || d.favorite) &&
                  d.title.toLowerCase().includes(query.toLowerCase()),
              )
              .map((d) => (
                <article className="cc-doc-tile" key={d.id}>
                  <button
                    onClick={() => setActive(d.id)}
                    aria-label={`Abrir ${d.title}`}
                  >
                    <div className="cc-doc-thumb-surface">
                      <DocThumbnail preview={d.preview} title={d.title} />
                    </div>
                  </button>
                  <footer>
                    <div className="min-w-0">
                      <button
                        className="text-left"
                        onClick={() => setActive(d.id)}
                      >
                        {d.title}
                      </button>
                      <small className="block cc-muted">
                        {d.wordCount} palabras
                      </small>
                    </div>
                    <div className="cc-actions">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${d.favorite ? "Quitar de" : "Añadir a"} favoritos ${d.title}`}
                        onClick={async () => {
                          await saveDoc(d.id, { favorite: !d.favorite });
                          refresh();
                        }}
                      >
                        <Star
                          size={15}
                          fill={d.favorite ? "currentColor" : "none"}
                        />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Exportar ${d.title}`}
                        onClick={async () => {
                          const doc = await loadDoc(d.id);
                          download(
                            JSON.stringify(doc, null, 2),
                            `${d.title.replace(/[^\p{L}\p{N}-]/gu, "-")}.json`,
                          );
                        }}
                      >
                        <Download size={15} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Eliminar ${d.title}`}
                        onClick={async () => {
                          if (
                            await askConfirm({
                              title: "¿Eliminar documento?",
                              message: d.title,
                              danger: true,
                              confirmLabel: "Eliminar",
                            })
                          ) {
                            await deleteDoc(d.id);
                            refresh();
                          }
                        }}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  </footer>
                </article>
              ))}
          </div>
          {!docs.length && (
            <Empty title="Tus ideas, en un documento propio">
              <Button onClick={() => void create()}>Crear documento</Button>
            </Empty>
          )}
          <input
            type="file"
            hidden
            ref={file}
            accept=".json,.txt,.html,.md"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                if (f.size > 15 * 1024 * 1024)
                  throw new Error("El documento supera 15 MB.");
                const text = await f.text();
                if (f.name.endsWith(".json")) {
                  const parsed = JSON.parse(text);
                  if (
                    !parsed ||
                    typeof parsed.title !== "string" ||
                    parsed.content?.type !== "doc"
                  )
                    throw new Error(
                      "Usa un documento JSON exportado por Cerebral Carlos.",
                    );
                  const d = await createDoc({
                    title: parsed.title,
                    content: parsed.content,
                    html: sanitizeHtml(
                      typeof parsed.html === "string" ? parsed.html : "",
                    ),
                    wordCount:
                      typeof parsed.wordCount === "number"
                        ? parsed.wordCount
                        : 0,
                  });
                  setActive(d.id);
                } else {
                  const html = f.name.endsWith(".html")
                    ? sanitizeHtml(text)
                    : text
                        .split("\n")
                        .map(
                          (l) =>
                            `<p>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`,
                        )
                        .join("");
                  const d = await createDoc({
                    title: f.name.replace(/\.[^.]+$/, ""),
                    html,
                    content: {
                      type: "doc",
                      content: [
                        {
                          type: "paragraph",
                          content: [{ type: "text", text: text || " " }],
                        },
                      ],
                    },
                  });
                  setActive(d.id);
                }
                refresh();
              } catch (ex) {
                setError((ex as Error).message);
              }
              e.target.value = "";
            }}
          />
        </>
      )}
      {active && (
        <DocEditor
          docId={active}
          onBack={() => {
            setActive("");
            refresh();
          }}
        />
      )}
    </>
  );
}
