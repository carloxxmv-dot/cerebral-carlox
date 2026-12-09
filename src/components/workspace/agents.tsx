"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus, Trash2, Download, FilePenLine } from "lucide-react";
import { Button, PageHeader, askConfirm } from "@/components/bc";
import { download, updateWorkspace, useWorkspace } from "@/lib/local/store";
import { uid, type Agent, type Skill } from "@/lib/local/model";
import {
  AVATAR_KINDS,
  AVATAR_LABELS,
  STATUS_LABELS,
  resolveAvatar,
  type AgentAvatarKind,
} from "@/lib/agentes/presence";
import { useAgentPresence } from "@/lib/agentes/use-presence";
import { AgentAvatarPortrait } from "@/components/agentes/room/avatar-portrait";
import { DemoBadge, Empty, ErrorMessage, Field, Modal, Notice } from "./ui";
import { RoomLiveStatus } from "./room-panel";
export default function AgentsPage({
  view,
}: {
  view: "general" | "team" | "skills";
}) {
  const w = useWorkspace(),
    presence = useAgentPresence(),
    [savingId, setSavingId] = useState(""),
    [agent, setAgent] = useState<Agent | null>(null),
    [skill, setSkill] = useState<Skill | null>(null),
    [error, setError] = useState("");
  const save = () => {
    try {
      if (agent) {
        if (!agent.name.trim() || !agent.role.trim())
          throw new Error("Escribe el nombre y la función del agente.");
        updateWorkspace((d) => ({
          ...d,
          agents: [
            { ...agent, isDemo: false, status: "Sin conectar" },
            ...d.agents.filter((a) => a.id !== agent.id),
          ],
        }));
        setAgent(null);
      }
      if (skill) {
        if (!skill.name.trim() || !skill.instructions.trim())
          throw new Error("Escribe el nombre y las instrucciones.");
        updateWorkspace((d) => ({
          ...d,
          skills: [
            { ...skill, isDemo: false },
            ...d.skills.filter((a) => a.id !== skill.id),
          ],
        }));
        setSkill(null);
      }
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const remove = async (id: string, kind: "agents" | "skills") => {
    if (
      await askConfirm({
        title: "¿Eliminar esta ficha?",
        danger: true,
        confirmLabel: "Eliminar",
      })
    )
      updateWorkspace((d) => ({
        ...d,
        [kind]: d[kind].filter((x) => x.id !== id),
      }));
  };
  return (
    <>
      <PageHeader
        display
        title={
          view === "skills"
            ? "Skills de vídeo"
            : view === "team"
              ? "Equipo"
              : "Agentes"
        }
        actions={
          view === "skills" ? (
            <Button
              variant="primary"
              leading={<Plus size={16} />}
              onClick={() =>
                setSkill({
                  id: uid(),
                  isDemo: false,
                  name: "",
                  description: "",
                  instructions: "",
                  category: "Vídeo",
                })
              }
            >
              Nueva skill
            </Button>
          ) : (
            <Button
              variant="primary"
              leading={<Plus size={16} />}
              onClick={() =>
                setAgent({
                  id: uid(),
                  isDemo: false,
                  name: "",
                  role: "",
                  instructions: "",
                  status: "Sin conectar",
                  skills: [],
                })
              }
            >
              Añadir agente
            </Button>
          )
        }
      />
      {view === "general" ? (
        <>
          <div className="cc-room-panel">
            <RoomLiveStatus agents={presence.agents} />
          </div>
          <div className="cc-split cc-section">
            <section className="cc-panel">
              <h2>Equipo propio</h2>
              <p className="cc-muted mt-3">
                {w.agents.filter((a) => !a.isDemo).length} fichas preparadas
              </p>
              <Link className="inline-block mt-4" href="/agentes/equipo">
                Ver equipo
              </Link>
            </section>
            <section className="cc-panel">
              <h2>Instrucciones de vídeo</h2>
              <p className="cc-muted mt-3">
                {w.skills.filter((a) => !a.isDemo).length} skills propias
              </p>
              <Link className="inline-block mt-4" href="/agentes/skills-video">
                Ver skills
              </Link>
            </section>
          </div>
        </>
      ) : (
        <>
          {view === "team" && (
            <section className="cc-panel mb-6">
              <div className="cc-between">
                <div>
                  <h2>Agentes en vivo (OpenBot)</h2>
                  <p className="cc-muted text-sm mt-1">
                    Elige qué agentes aparecen en el salón animado y personaliza su aspecto.
                  </p>
                </div>
                <span className="cc-badge">
                  {presence.agents.filter((a) => a.visibleInRoom).length} visibles
                </span>
              </div>
              {presence.error && <ErrorMessage text={presence.error} />}
              {presence.migrationMissing ? (
                <p className="cc-muted text-sm mt-4">
                  Falta aplicar la migración de presencia en Supabase para guardar el estado en vivo.
                </p>
              ) : presence.loading ? (
                <p className="cc-muted text-sm mt-4">Cargando estado en vivo...</p>
              ) : !presence.agents.length ? (
                <p className="cc-muted text-sm mt-4">
                  Esperando la primera lectura del sincronizador local de tu Mac (0 créditos de IA).
                </p>
              ) : (
                <div className="mt-4">
                  {presence.agents.map((item) => {
                    const busy = savingId === item.externalAgentId;
                    return (
                      <div className="cc-list-item flex-col items-stretch gap-4" key={item.externalAgentId}>
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="flex items-start gap-4 min-w-0 flex-1">
                            <AgentAvatarPortrait
                              avatar={item.resolvedAvatar}
                              name={item.name}
                              status={item.effectiveStatus}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="cc-row flex-wrap">
                                <h2>{item.name}</h2>
                                <span className="cc-badge">
                                  {STATUS_LABELS[item.effectiveStatus]}
                                </span>
                                {item.activityLabel && (
                                  <span className="cc-muted text-sm">
                                    {item.activityLabel}
                                  </span>
                                )}
                              </div>
                              {item.role && (
                                <p className="text-sm font-medium mt-1" style={{ color: "var(--text)" }}>
                                  {item.role}
                                </p>
                              )}
                              {item.summary && (
                                <p className="cc-muted text-sm mt-1">
                                  {item.summary}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="cc-actions shrink-0">
                            <select
                              aria-label={`Aspecto de ${item.name}`}
                              className="cc-input"
                              style={{ width: "auto", maxWidth: 230 }}
                              disabled={busy}
                              value={item.avatar}
                              onChange={(e) => {
                                const avatar = e.target.value as AgentAvatarKind;
                                setSavingId(item.externalAgentId);
                                void presence
                                  .updatePreference(item.externalAgentId, { avatar })
                                  .catch((err: unknown) =>
                                    setError(
                                      err instanceof Error
                                        ? err.message
                                        : "No se pudo cambiar el aspecto.",
                                    ),
                                  )
                                  .finally(() => setSavingId(""));
                              }}
                            >
                              {AVATAR_KINDS.map((kind) => (
                                <option key={kind} value={kind}>
                                  {AVATAR_LABELS[kind]}
                                </option>
                              ))}
                            </select>
                            <Button
                              variant={item.visibleInRoom ? "primary" : "ghost"}
                              disabled={busy}
                              onClick={() => {
                                setSavingId(item.externalAgentId);
                                void presence
                                  .updatePreference(item.externalAgentId, {
                                    visibleInRoom: !item.visibleInRoom,
                                  })
                                  .catch((err: unknown) =>
                                    setError(
                                      err instanceof Error
                                        ? err.message
                                        : "No se pudo cambiar la visibilidad.",
                                    ),
                                  )
                                  .finally(() => setSavingId(""));
                              }}
                            >
                              {item.visibleInRoom ? "En el salón" : "Oculto"}
                            </Button>
                          </div>
                        </div>
                        {item.skills.length > 0 && (
                          <div className="pt-3 border-t border-[var(--border)]">
                            <div className="cc-muted text-xs uppercase tracking-wider mb-2">
                              Skills ({item.skills.length})
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {item.skills.map((sk) => (
                                <div
                                  key={sk.name}
                                  className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs"
                                >
                                  <div className="font-semibold">
                                    {sk.name}
                                  </div>
                                  {sk.summary && (
                                    <div className="cc-muted mt-0.5 leading-snug">
                                      {sk.summary}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
          <Notice>
            {view === "team"
              ? "Las fichas locales completan tu catálogo manual del equipo. Los agentes de OpenBot arriba se sincronizan en vivo desde tu Mac."
              : "Guarda tus procesos e instrucciones. Las skills no ejecutan procesos por sí solas."}
          </Notice>
          <div className="cc-panel">
            {view === "team"
              ? w.agents.map((a) => (
                  <div className="cc-list-item" key={a.id}>
                    <div className="flex items-start gap-4 min-w-0 flex-1">
                      <AgentAvatarPortrait
                        avatar={resolveAvatar(a.name, "auto")}
                        name={a.name}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="cc-row">
                          <h2>{a.name}</h2>
                          {a.isDemo && <DemoBadge />}
                          <span className="cc-badge">{a.status}</span>
                        </div>
                        <p>{a.role}</p>
                        <div className="cc-row mt-3">
                          {a.skills.map((s) => (
                            <span className="cc-badge" key={s}>
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="cc-actions shrink-0">
                      <Button
                        variant="ghost"
                        onClick={() => setAgent(a)}
                        leading={<FilePenLine size={16} />}
                      >
                        Editar
                      </Button>
                      <Button
                        aria-label={`Eliminar ${a.name}`}
                        variant="ghost"
                        onClick={() => void remove(a.id, "agents")}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                ))
              : w.skills.map((s) => (
                  <div className="cc-list-item" key={s.id}>
                    <div>
                      <div className="cc-row">
                        <h2>{s.name}</h2>
                        {s.isDemo && <DemoBadge />}
                      </div>
                      <p>{s.description}</p>
                      <span className="cc-badge mt-3">{s.category}</span>
                    </div>
                    <div className="cc-actions">
                      <Button variant="ghost" onClick={() => setSkill(s)}>
                        Editar
                      </Button>
                      <Button
                        variant="ghost"
                        aria-label={`Descargar ${s.name}`}
                        onClick={() =>
                          download(
                            `# ${s.name}\n\n${s.instructions}`,
                            `${s.name.replace(/[^\p{L}\p{N}-]/gu, "-")}.md`,
                            "text/markdown",
                          )
                        }
                      >
                        <Download size={16} />
                      </Button>
                      <Button
                        variant="ghost"
                        aria-label={`Eliminar ${s.name}`}
                        onClick={() => void remove(s.id, "skills")}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                ))}
          </div>
          {(view === "team" ? !w.agents.length : !w.skills.length) && (
            <Empty
              title={
                view === "team"
                  ? "Todavía no hay agentes"
                  : "Todavía no hay skills"
              }
            />
          )}
        </>
      )}
      {(agent || skill) && (
        <Modal
          title={agent ? "Ficha de agente" : "Skill de vídeo"}
          onClose={() => {
            setAgent(null);
            setSkill(null);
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
            {agent ? (
              <>
                <Field label="Nombre">
                  <input
                    required
                    autoFocus
                    className="cc-input"
                    value={agent.name}
                    onChange={(e) =>
                      setAgent({ ...agent, name: e.target.value })
                    }
                  />
                </Field>
                <Field label="Función">
                  <input
                    required
                    className="cc-input"
                    value={agent.role}
                    onChange={(e) =>
                      setAgent({ ...agent, role: e.target.value })
                    }
                  />
                </Field>
                <Field label="Instrucciones">
                  <textarea
                    className="cc-input"
                    value={agent.instructions}
                    onChange={(e) =>
                      setAgent({ ...agent, instructions: e.target.value })
                    }
                  />
                </Field>
                <Field label="Skills separadas por comas">
                  <input
                    className="cc-input"
                    value={agent.skills.join(",")}
                    onChange={(e) =>
                      setAgent({
                        ...agent,
                        skills: e.target.value.split(",").map((s) => s.trim()),
                      })
                    }
                  />
                </Field>
              </>
            ) : skill ? (
              <>
                <Field label="Nombre">
                  <input
                    required
                    autoFocus
                    className="cc-input"
                    value={skill.name}
                    onChange={(e) =>
                      setSkill({ ...skill, name: e.target.value })
                    }
                  />
                </Field>
                <Field label="Categoría">
                  <input
                    className="cc-input"
                    value={skill.category}
                    onChange={(e) =>
                      setSkill({ ...skill, category: e.target.value })
                    }
                  />
                </Field>
                <Field label="Descripción">
                  <input
                    className="cc-input"
                    value={skill.description}
                    onChange={(e) =>
                      setSkill({ ...skill, description: e.target.value })
                    }
                  />
                </Field>
                <Field label="Instrucciones">
                  <textarea
                    required
                    className="cc-input"
                    style={{ minHeight: 240 }}
                    value={skill.instructions}
                    onChange={(e) =>
                      setSkill({ ...skill, instructions: e.target.value })
                    }
                  />
                </Field>
              </>
            ) : null}
            <ErrorMessage text={error} />
            <Button variant="primary" type="submit">
              Guardar ficha
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
