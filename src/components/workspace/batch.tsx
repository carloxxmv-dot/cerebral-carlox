"use client";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/bc";
import {
  uid,
  NETWORKS,
  validatePost,
  type Network,
  type Post,
} from "@/lib/local/model";
import { download, updateWorkspace, useWorkspace } from "@/lib/local/store";
import { saveMedia } from "@/lib/local/media";
import { Field, Modal, Notice, ErrorMessage } from "./ui";
import {
  parseBatchDraft,
  type BatchDraft,
  type BatchRow,
} from "@/lib/local/batch";
const KEY = "cc-batch-draft-v1";
export function BatchComposer({ onClose }: { onClose: () => void }) {
  const w = useWorkspace(),
    [draft, setDraft] = useState<BatchDraft>({
      brandId: w.selectedBrandId || w.brands[0]?.id || "",
      networks: ["instagram"],
      format: "post",
      rows: [],
    }),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirmDiscard, setConfirmDiscard] = useState(false),
    [corrupt, setCorrupt] = useState<string | null>(null);
  useEffect(() => {
    let raw = "";
    try {
      raw = localStorage.getItem(KEY) ?? "";
      if (raw) setDraft(parseBatchDraft(raw));
    } catch (e) {
      setCorrupt(raw);
      setError(
        e instanceof Error ? e.message : "No se pudo recuperar el lote.",
      );
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready && corrupt === null)
      try {
        localStorage.setItem(KEY, JSON.stringify(draft));
      } catch {
        setError("No se pudo guardar el borrador del lote.");
      }
  }, [draft, ready, corrupt]);
  const row = (id: string, patch: Partial<BatchRow>) =>
    setDraft((d) => ({
      ...d,
      rows: d.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  const add = () =>
    setDraft((d) => ({
      ...d,
      rows: [
        ...d.rows,
        { id: uid(), title: "", caption: "", at: "", mediaIds: [] },
      ],
    }));
  const submit = () => {
    try {
      if (!draft.rows.length || !draft.networks.length)
        throw new Error("Añade al menos una fila y una red.");
      const posts: Post[] = draft.rows.flatMap((r) =>
        draft.networks.map((network) => ({
          id: uid(),
          isDemo: false,
          brandId: draft.brandId,
          title: r.title,
          caption: r.caption,
          network,
          format: draft.format,
          status: r.at ? "planned" : "draft",
          scheduledAt: r.at,
          mediaIds: r.mediaIds,
          publishedUrl: "",
          tags: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })),
      );
      for (const p of posts) {
        const issue = validatePost(p);
        if (issue) throw new Error(issue);
      }
      updateWorkspace((d) => ({ ...d, posts: [...posts, ...d.posts] }));
      localStorage.removeItem(KEY);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  if (corrupt !== null)
    return (
      <Modal title="Recuperar lote" onClose={onClose}>
        <ErrorMessage text={error} />
        <p>
          El contenido original sigue intacto. Descarga una copia para revisarla
          o descártalo expresamente para empezar de nuevo.
        </p>
        <div className="cc-actions mt-4">
          <Button onClick={() => download(corrupt, "lote-sin-recuperar.json")}>
            Descargar original
          </Button>
          <Button onClick={() => setConfirmDiscard(true)}>
            Descartar original
          </Button>
        </div>
        {confirmDiscard && (
          <div className="cc-notice mt-4" role="alert">
            <p>Se eliminará el lote que no se ha podido recuperar.</p>
            <div className="cc-actions">
              <Button onClick={() => setConfirmDiscard(false)}>
                Conservar
              </Button>
              <Button
                onClick={() => {
                  try {
                    localStorage.removeItem(KEY);
                    setCorrupt(null);
                    setConfirmDiscard(false);
                    setError("");
                  } catch {
                    setError(
                      "No se pudo descartar el lote. Permite el almacenamiento del navegador.",
                    );
                  }
                }}
              >
                Confirmar descarte
              </Button>
            </div>
          </div>
        )}
      </Modal>
    );
  return (
    <Modal title="Programar en lote" onClose={onClose} wide>
      <Notice>
        El lote se conserva al cerrar. Guardar crea borradores y planificación
        local, sin enviar a redes sociales.
      </Notice>
      <div className="cc-form">
        <div className="cc-form-grid">
          <Field label="Marca">
            <select
              className="cc-input"
              value={draft.brandId}
              onChange={(e) => setDraft({ ...draft, brandId: e.target.value })}
            >
              <option value="">Seleccionar marca</option>
              {w.brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Formato">
            <select
              className="cc-input"
              value={draft.format}
              onChange={(e) =>
                setDraft({ ...draft, format: e.target.value as Post["format"] })
              }
            >
              <option value="post">Post</option>
              <option value="reel">Reel</option>
              <option value="story">Historia</option>
              <option value="carousel">Carrusel</option>
              <option value="video">Vídeo</option>
              <option value="pin">Pin</option>
            </select>
          </Field>
        </div>
        <fieldset>
          <legend className="text-sm font-medium mb-3">Destinos</legend>
          <div className="cc-row">
            {NETWORKS.map((n) => (
              <label key={n} className="cc-row text-sm">
                <input
                  type="checkbox"
                  checked={draft.networks.includes(n)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      networks: e.target.checked
                        ? [...draft.networks, n]
                        : draft.networks.filter((x) => x !== n),
                    })
                  }
                />
                {n}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Añadir archivos como filas">
          <input
            type="file"
            multiple
            accept="image/*,video/*"
            className="cc-input"
            disabled={busy}
            onChange={async (e) => {
              const files = Array.from(e.target.files ?? []);
              setBusy(true);
              try {
                const rows: BatchRow[] = [];
                for (const f of files) {
                  const id = await saveMedia(f);
                  rows.push({
                    id: uid(),
                    title: f.name.replace(/\.[^.]+$/, ""),
                    caption: "",
                    at: "",
                    mediaIds: [id],
                  });
                }
                setDraft((d) => ({ ...d, rows: [...d.rows, ...rows] }));
              } catch (ex) {
                setError((ex as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          />
        </Field>
        {draft.rows.map((r, i) => (
          <div className="cc-panel" key={r.id}>
            <div className="cc-between mb-4">
              <h3>Publicación {i + 1}</h3>
              <Button
                variant="ghost"
                aria-label={`Quitar publicación ${i + 1}`}
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    rows: d.rows.filter((x) => x.id !== r.id),
                  }))
                }
              >
                <Trash2 size={16} />
              </Button>
            </div>
            <div className="cc-form-grid">
              <Field label="Título">
                <input
                  className="cc-input"
                  value={r.title}
                  onChange={(e) => row(r.id, { title: e.target.value })}
                />
              </Field>
              <Field label="Fecha y hora">
                <input
                  type="datetime-local"
                  className="cc-input"
                  value={r.at}
                  onChange={(e) => row(r.id, { at: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Texto">
              <textarea
                className="cc-input mt-2"
                value={r.caption}
                onChange={(e) => row(r.id, { caption: e.target.value })}
              />
            </Field>
            {!!r.mediaIds.length && (
              <span className="cc-badge mt-2">
                {r.mediaIds.length} archivos locales
              </span>
            )}
          </div>
        ))}
        <Button leading={<Plus size={16} />} onClick={add}>
          Añadir fila
        </Button>
        <ErrorMessage text={error} />
        <div className="cc-actions">
          <Button
            variant="primary"
            disabled={busy || !draft.rows.length || !draft.networks.length}
            onClick={submit}
          >
            Guardar {draft.rows.length * draft.networks.length} publicaciones
          </Button>
          <Button variant="ghost" onClick={() => setConfirmDiscard(true)}>
            Descartar lote
          </Button>
        </div>
        {confirmDiscard && (
          <div className="cc-notice" role="alert">
            <p>
              ¿Descartar este lote? Las publicaciones que todavía no has
              guardado se perderán.
            </p>
            <div className="cc-actions mt-3">
              <Button
                variant="outline"
                onClick={() => setConfirmDiscard(false)}
              >
                Conservar lote
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  localStorage.removeItem(KEY);
                  onClose();
                }}
              >
                Descartar lote
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
