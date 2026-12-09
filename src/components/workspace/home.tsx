"use client";
import Link from "next/link";
import { useState } from "react";
import { Plus, ArrowUpRight } from "lucide-react";
import { Button, PageHeader } from "@/components/bc";
import { useWorkspace } from "@/lib/local/store";
import { type Post } from "@/lib/local/model";
import { useBrandClock } from "./use-brand-clock";
import { RoomLiveStatus } from "./room-panel";
import { PostComposer, STATUS } from "./social";
import { useAgentPresence } from "@/lib/agentes/use-presence";
export default function HomePage() {
  const w = useWorkspace(),
    presence = useAgentPresence(),
    [newPost, setNewPost] = useState(false),
    [editing, setEditing] = useState<Post | null>(null);
  const clock = useBrandClock(
    w.brands.find((b) => b.id === w.selectedBrandId)?.timezone,
  );
  const currentDay = clock?.date ?? "";
  const posts = w.posts.filter(
    (p) =>
      (!w.selectedBrandId || p.brandId === w.selectedBrandId) &&
      p.scheduledAt.slice(0, 10) === currentDay,
  );
  return (
    <>
      <PageHeader
        display
        title={`Hola, ${w.displayName || "Carlos"}`}
        actions={
          <Button
            variant="primary"
            leading={<Plus size={16} />}
            onClick={() => setNewPost(true)}
          >
            Nueva publicación
          </Button>
        }
      />
      {!w.brands.length && (
        <div className="cc-onboarding">
          <div>
            <h2>Añade tu primera marca</h2>
          </div>
          <Link className="cc-link-button" href="/ajustes">
            Añadir marca <ArrowUpRight size={16} />
          </Link>
        </div>
      )}
      <div className="cc-home-grid">
        <section className="cc-room-panel">
          <div className="cc-between">
            <h2>Tu equipo</h2>
            <Link href="/agentes/equipo" className="cc-row text-sm">
              Gestionar agentes <ArrowUpRight size={15} />
            </Link>
          </div>
          <RoomLiveStatus agents={presence.agents} actionHref="" />
        </section>
        <section className="cc-home-aside">
          <div className="cc-between">
            <h2>Posts diarios</h2>
            <span className="cc-badge">{posts.length}</span>
          </div>
          <p className="cc-muted text-sm mt-2">
            {currentDay
              ? new Date(`${currentDay}T12:00:00`).toLocaleDateString("es", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })
              : "—"}
          </p>
          {posts.length ? (
            posts.map((p) => (
              <button
                key={p.id}
                className="cc-post-mini text-left w-full"
                onClick={() => setEditing(p)}
              >
                {p.title}
                <small>
                  {p.scheduledAt.slice(11, 16)} · {p.network} ·{" "}
                  {STATUS[p.status]}
                </small>
              </button>
            ))
          ) : (
            <div className="py-8">
              <p className="cc-muted">No tienes publicaciones para hoy.</p>
              <Button className="mt-4" onClick={() => setNewPost(true)}>
                Planificar un post
              </Button>
            </div>
          )}
          <Link className="cc-row text-sm mt-6" href="/redes">
            Abrir calendario <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>
      {w.darkMode && (
        <div className="cc-terminal cc-section">
          cerebral / espacio local
          <br />
          Contenido guardado en este navegador
          <br />
          Integraciones externas pendientes
        </div>
      )}
      {(newPost || editing) && (
        <PostComposer
          post={editing ?? undefined}
          day={currentDay}
          onClose={() => {
            setNewPost(false);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
