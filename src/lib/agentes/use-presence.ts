"use client";
import { useCallback, useEffect, useState } from "react";
import type { AgentAvatarKind, AgentPresenceItem } from "./presence";
import { isRemoteSyncEnabled } from "@/lib/supabase/remote";

export interface PresenceHookState {
  agents: AgentPresenceItem[];
  loading: boolean;
  error: string;
  syncConfigured: boolean;
  migrationMissing: boolean;
  updatePreference: (
    externalAgentId: string,
    patch: { visibleInRoom?: boolean; avatar?: AgentAvatarKind },
  ) => Promise<void>;
  refresh: () => Promise<void>;
}

const POLL_MS = 4000;

export function useAgentPresence(): PresenceHookState {
  const [agents, setAgents] = useState<AgentPresenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncConfigured, setSyncConfigured] = useState(false);
  const [migrationMissing, setMigrationMissing] = useState(false);

  const refresh = useCallback(async () => {
    if (!isRemoteSyncEnabled()) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/agentes/presence", { cache: "no-store" });
      if (res.status === 401) {
        setLoading(false);
        return;
      }
      const data = (await res.json()) as {
        agents?: AgentPresenceItem[];
        syncConfigured?: boolean;
        migrationMissing?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "No se pudo leer el estado del equipo.");
      }
      setAgents(Array.isArray(data.agents) ? data.agents : []);
      setSyncConfigured(Boolean(data.syncConfigured));
      setMigrationMissing(Boolean(data.migrationMissing));
      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error leyendo la presencia de los agentes.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const updatePreference = useCallback(
    async (
      externalAgentId: string,
      patch: { visibleInRoom?: boolean; avatar?: AgentAvatarKind },
    ) => {
      setAgents((prev) =>
        prev.map((a) =>
          a.externalAgentId === externalAgentId ? { ...a, ...patch } : a,
        ),
      );
      const res = await fetch("/api/agentes/presence", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ externalAgentId, ...patch }),
      });
      const data = (await res.json()) as {
        agent?: AgentPresenceItem;
        error?: string;
      };
      if (!res.ok) {
        await refresh();
        throw new Error(
          data.error || "No se pudo guardar la configuración del salón.",
        );
      }
      if (data.agent) {
        setAgents((prev) =>
          prev.map((a) =>
            a.externalAgentId === externalAgentId ? data.agent! : a,
          ),
        );
      }
    },
    [refresh],
  );

  return {
    agents,
    loading,
    error,
    syncConfigured,
    migrationMissing,
    updatePreference,
    refresh,
  };
}
