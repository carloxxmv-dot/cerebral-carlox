"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  STATUS_LABELS,
  summarizeRoomPresence,
  type AgentPresenceItem,
} from "@/lib/agentes/presence";
import { AgentRoom } from "./room";

export function RoomLiveStatus({
  agents,
  actionHref = "/agentes/equipo",
  actionLabel = "Configurar equipo",
}: {
  agents: AgentPresenceItem[];
  actionHref?: string;
  actionLabel?: string;
}) {
  const summary = summarizeRoomPresence(agents);
  const visible = agents.filter((a) => a.visibleInRoom);

  return (
    <>
      <AgentRoom agents={agents} />
      <div className="cc-between text-sm mt-3">
        <div className="cc-row flex-wrap">
          <span className="cc-badge">{summary.badgeText}</span>
          {visible.map((agent) => (
            <span className="cc-badge" key={agent.externalAgentId}>
              {agent.name} · {STATUS_LABELS[agent.effectiveStatus]}
            </span>
          ))}
        </div>
        {actionHref && (
          <Link href={actionHref} className="cc-row text-sm">
            {actionLabel} <ArrowUpRight size={15} />
          </Link>
        )}
      </div>
    </>
  );
}
