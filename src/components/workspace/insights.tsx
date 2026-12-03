"use client";
import { useState } from "react";
import { Plus, Trash2, Download } from "lucide-react";
import { Button, PageHeader, askConfirm } from "@/components/bc";
import { download, updateWorkspace, useWorkspace } from "@/lib/local/store";
import {
  NETWORKS,
  dateKey,
  retention,
  uid,
  type HookTest,
  type Metric,
  type Network,
} from "@/lib/local/model";
import { Empty, ErrorMessage, Field, Modal, Notice } from "./ui";
export default function InsightsPage({
  view,
}: {
  view: "hooks" | "analytics";
}) {
  const w = useWorkspace(),
    [hook, setHook] = useState<HookTest | null>(null),
    [metric, setMetric] = useState<Metric | null>(null),
    [error, setError] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [net, setNet] = useState("all");
  const hooks = w.hooks.filter(
      (h) => !w.selectedBrandId || h.brandId === w.selectedBrandId,
    ),
    metrics = w.metrics.filter(
      (m) =>
        (!w.selectedBrandId || m.brandId === w.selectedBrandId) &&
        (!from || m.date >= from) &&
        (!to || m.date <= to) &&
        (net === "all" || m.network === net),
    );
  const save = () => {
    try {
      if (hook) {
        if (
          !hook.brandId ||
          !hook.title.trim() ||
          !hook.a.trim() ||
          !hook.b.trim()
        )
          throw new Error("Completa la marca, título y ambas variantes.");
        if (
          hook.retainedA > hook.impressionsA ||
          hook.retainedB > hook.impressionsB
        )
          throw new Error(
            "Las vistas de 3 segundos no pueden superar las impresiones.",
          );
        updateWorkspace((d) => ({
          ...d,
          hooks: [hook, ...d.hooks.filter((x) => x.id !== hook.id)],
        }));
        setHook(null);
      }
      if (metric) {
        if (!metric.brandId || !metric.date)
          throw new Error("Completa la marca y la fecha.");
        updateWorkspace((d) => ({
          ...d,
          metrics: [metric, ...d.metrics.filter((x) => x.id !== metric.id)],
        }));
        setMetric(null);
      }
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const create = () =>
    view === "hooks"
      ? setHook({
          id: uid(),
          isDemo: false,
          brandId: w.selectedBrandId || w.brands[0]?.id || "",
          title: "",
          a: "",
          b: "",
          impressionsA: 0,
          retainedA: 0,
          impressionsB: 0,
          retainedB: 0,
          notes: "",
        })
      : setMetric({
          id: uid(),
          isDemo: false,
          brandId: w.selectedBrandId || w.brands[0]?.id || "",
          date: dateKey(new Date()),
          network: "instagram",
          reach: 0,
          impressions: 0,
          likes: 0,
          comments: 0,
          saves: 0,
          followers: 0,
          source: "manual",
        });
  const sum = (k: "reach" | "impressions" | "likes" | "comments" | "saves") =>
    metrics.reduce((v, m) => v + m[k], 0);
  const dates = Array.from(new Set(metrics.map((m) => m.date)))
      .sort()
      .slice(-14),
    counts = dates.map((d) =>
      metrics
        .filter((m) => m.date === d)
        .reduce((n, m) => n + m.impressions, 0),
    ),
    max = Math.max(...counts, 1);
  const brandField = (
    <Field label="Marca">
      <select
        className="cc-input"
        required
        value={hook?.brandId ?? metric?.brandId ?? ""}
        onChange={(e) => {
          if (hook) setHook({ ...hook, brandId: e.target.value });
          if (metric) setMetric({ ...metric, brandId: e.target.value });
        }}
      >
        <option value="">Seleccionar marca</option>
        {w.brands.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </Field>
  );
  return (
    <>
      <PageHeader
        display
        title={view === "hooks" ? "Test de hooks" : "Analítica"}
        actions={
          <>
            <Button
              leading={<Download size={16} />}
              onClick={() =>
                download(
                  JSON.stringify(view === "hooks" ? hooks : metrics, null, 2),
                  view === "hooks" ? "hooks.json" : "analitica.json",
                )
              }
            >
              Exportar
            </Button>
            <Button
              variant="primary"
              leading={<Plus size={16} />}
              onClick={create}
            >
              {view === "hooks" ? "Nuevo test" : "Añadir métricas"}
            </Button>
          </>
        }
      />
      <Notice>
        {view === "hooks"
          ? "Compara dos aperturas con resultados introducidos manualmente. No se publican pruebas en ninguna red."
          : "Datos manuales. Las cuentas sociales no están conectadas; no se muestran resultados inventados."}
      </Notice>
      <ErrorMessage text={error} />
      {view === "hooks" ? (
        <>
          {!hooks.length ? (
            <Empty title="Encuentra la apertura que funciona">
              <Button onClick={create}>Preparar test A/B</Button>
            </Empty>
          ) : (
            hooks.map((h) => {
              const a = retention(h.retainedA, h.impressionsA),
                b = retention(h.retainedB, h.impressionsB);
              return (
                <section className="cc-panel cc-section" key={h.id}>
                  <div className="cc-between">
                    <h2>{h.title}</h2>
                    <div className="cc-actions">
                      <Button onClick={() => setHook(h)}>
                        Editar test y resultados
                      </Button>
                      <Button
                        variant="ghost"
                        aria-label={`Eliminar ${h.title}`}
                        onClick={async () => {
                          if (
                            await askConfirm({
                              title: "¿Eliminar este test?",
                              danger: true,
                              confirmLabel: "Eliminar",
                            })
                          )
                            updateWorkspace((d) => ({
                              ...d,
                              hooks: d.hooks.filter((x) => x.id !== h.id),
                            }));
                        }}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                  <div className="cc-split mt-6">
                    <div>
                      <span className="cc-badge">Variante A</span>
                      <p className="mt-3 whitespace-pre-wrap">{h.a}</p>
                      <p className="cc-muted text-sm mt-4">
                        {h.impressionsA} impresiones ·{" "}
                        {a === null ? "Sin resultados" : `${a}% a 3 segundos`}
                      </p>
                    </div>
                    <div>
                      <span className="cc-badge">Variante B</span>
                      <p className="mt-3 whitespace-pre-wrap">{h.b}</p>
                      <p className="cc-muted text-sm mt-4">
                        {h.impressionsB} impresiones ·{" "}
                        {b === null ? "Sin resultados" : `${b}% a 3 segundos`}
                      </p>
                    </div>
                  </div>
                  {a !== null && b !== null && (
                    <p className="text-sm mt-6">
                      {a === b
                        ? "Las tasas registradas son iguales."
                        : `Mayor retención observada en la variante ${a > b ? "A" : "B"}.`}{" "}
                      Comparación descriptiva, sin significación estadística.
                    </p>
                  )}
                </section>
              );
            })
          )}
        </>
      ) : (
        <>
          <div className="cc-toolbar">
            <div className="cc-actions">
              <Field label="Desde">
                <input
                  type="date"
                  className="cc-input"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </Field>
              <Field label="Hasta">
                <input
                  type="date"
                  className="cc-input"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </Field>
              <Field label="Red">
                <select
                  className="cc-input"
                  value={net}
                  onChange={(e) => setNet(e.target.value)}
                >
                  <option value="all">Todas</option>
                  {NETWORKS.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
          {metrics.length ? (
            <>
              <div className="cc-metric-strip">
                {[
                  ["Impresiones", sum("impressions")],
                  ["Alcance registrado", sum("reach")],
                  [
                    "Interacciones",
                    sum("likes") + sum("comments") + sum("saves"),
                  ],
                  ["Guardados", sum("saves")],
                ].map(([l, n]) => (
                  <div key={l}>
                    <strong>{Number(n).toLocaleString("es")}</strong>
                    <span>{l}</span>
                  </div>
                ))}
              </div>
              <section className="cc-panel">
                <h2>Impresiones por día</h2>
                <div className="cc-bar-chart mt-6">
                  {dates.map((d, i) => (
                    <div key={d}>
                      <span>{counts[i]}</span>
                      <i style={{ height: `${(counts[i] / max) * 125}px` }} />
                      <span>{d.slice(5)}</span>
                    </div>
                  ))}
                </div>
              </section>
              <div className="cc-table-wrap cc-panel cc-section">
                <table className="cc-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Red</th>
                      <th>Impresiones</th>
                      <th>Seguidores</th>
                      <th>Origen</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <button onClick={() => setMetric(m)}>{m.date}</button>
                        </td>
                        <td>{m.network}</td>
                        <td>{m.impressions}</td>
                        <td>{m.followers}</td>
                        <td>Manual</td>
                        <td>
                          <Button size="sm" onClick={() => setMetric(m)}>
                            Editar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Eliminar métricas ${m.date}`}
                            onClick={async () => {
                              if (
                                await askConfirm({
                                  title: "¿Eliminar estas métricas?",
                                  danger: true,
                                  confirmLabel: "Eliminar",
                                })
                              )
                                updateWorkspace((d) => ({
                                  ...d,
                                  metrics: d.metrics.filter(
                                    (x) => x.id !== m.id,
                                  ),
                                }));
                            }}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <Empty title="Todavía no hay métricas en este periodo">
              <Button onClick={create}>Añadir resultados manuales</Button>
            </Empty>
          )}
        </>
      )}
      {(hook || metric) && (
        <Modal
          title={hook ? "Test de hooks" : "Resultados manuales"}
          onClose={() => {
            setHook(null);
            setMetric(null);
            setError("");
          }}
        >
          <form
            className="cc-form"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            {brandField}
            {hook ? (
              <>
                <Field label="Título del test">
                  <input
                    required
                    className="cc-input"
                    value={hook.title}
                    onChange={(e) =>
                      setHook({ ...hook, title: e.target.value })
                    }
                  />
                </Field>
                <div className="cc-form-grid">
                  <Field label="Hook A">
                    <textarea
                      required
                      className="cc-input"
                      value={hook.a}
                      onChange={(e) => setHook({ ...hook, a: e.target.value })}
                    />
                  </Field>
                  <Field label="Hook B">
                    <textarea
                      required
                      className="cc-input"
                      value={hook.b}
                      onChange={(e) => setHook({ ...hook, b: e.target.value })}
                    />
                  </Field>
                </div>
                <div className="cc-form-grid">
                  {(
                    [
                      "impressionsA",
                      "retainedA",
                      "impressionsB",
                      "retainedB",
                    ] as const
                  ).map((key, i) => (
                    <Field
                      key={key}
                      label={
                        [
                          "Impresiones A",
                          "Vistas de 3 segundos A",
                          "Impresiones B",
                          "Vistas de 3 segundos B",
                        ][i]
                      }
                    >
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        className="cc-input"
                        value={hook[key]}
                        onChange={(e) =>
                          setHook({ ...hook, [key]: Number(e.target.value) })
                        }
                      />
                    </Field>
                  ))}
                </div>
                <Field label="Conclusiones">
                  <textarea
                    className="cc-input"
                    value={hook.notes}
                    onChange={(e) =>
                      setHook({ ...hook, notes: e.target.value })
                    }
                  />
                </Field>
              </>
            ) : metric ? (
              <>
                <div className="cc-form-grid">
                  <Field label="Fecha">
                    <input
                      type="date"
                      required
                      className="cc-input"
                      value={metric.date}
                      onChange={(e) =>
                        setMetric({ ...metric, date: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Red">
                    <select
                      className="cc-input"
                      value={metric.network}
                      onChange={(e) =>
                        setMetric({
                          ...metric,
                          network: e.target.value as Network,
                        })
                      }
                    >
                      {NETWORKS.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </Field>
                  {(
                    [
                      "reach",
                      "impressions",
                      "likes",
                      "comments",
                      "saves",
                      "followers",
                    ] as const
                  ).map((k, i) => (
                    <Field
                      key={k}
                      label={
                        [
                          "Alcance",
                          "Impresiones",
                          "Me gusta",
                          "Comentarios",
                          "Guardados",
                          "Seguidores (total)",
                        ][i]
                      }
                    >
                      <input
                        type="number"
                        required
                        min="0"
                        step="1"
                        className="cc-input"
                        value={metric[k]}
                        onChange={(e) =>
                          setMetric({ ...metric, [k]: Number(e.target.value) })
                        }
                      />
                    </Field>
                  ))}
                </div>
              </>
            ) : null}
            <ErrorMessage text={error} />
            <Button variant="primary" type="submit" disabled={!w.brands.length}>
              Guardar resultados
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
