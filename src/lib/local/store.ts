"use client";
import { useEffect, useSyncExternalStore } from "react";
import { isRemoteSyncEnabled } from "@/lib/supabase/remote";
import {
  EMPTY_WORKSPACE,
  newWorkspace,
  parseWorkspace,
  type Workspace,
} from "./model";

export const WORKSPACE_KEY = "cc-workspace-v1";
let current: Workspace = EMPTY_WORKSPACE;
let loaded = false;
let remoteHydrated = false;
let failure = "";
let damaged = false;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let pendingRemote: Workspace | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

async function pushWorkspaceRemote(
  data: Workspace,
  keepalive = false,
): Promise<void> {
  if (!isRemoteSyncEnabled()) return;
  if (
    window.location.pathname === "/login" ||
    window.location.pathname.startsWith("/auth")
  ) {
    return;
  }

  const res = await fetch("/api/workspace/state", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workspace: data }),
    keepalive,
  });

  if (res.status === 401) return;
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      payload.error || "No se pudo sincronizar el espacio con Supabase.",
    );
  }
}

function scheduleRemoteSync(data: Workspace) {
  if (!isRemoteSyncEnabled()) return;
  pendingRemote = data;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    const target = pendingRemote;
    pendingRemote = null;
    syncTimer = null;
    if (!target) return;
    void pushWorkspaceRemote(target).catch((err: unknown) => {
      failure =
        err instanceof Error
          ? err.message
          : "No se pudo guardar en Supabase. Se conserva la copia local.";
      notify();
    });
  }, 300);
}

async function hydrateRemoteWorkspace() {
  if (remoteHydrated || !isRemoteSyncEnabled()) return;
  if (
    window.location.pathname === "/login" ||
    window.location.pathname.startsWith("/auth")
  ) {
    return;
  }
  remoteHydrated = true;
  try {
    const res = await fetch("/api/workspace/state");
    if (res.status === 401) return;
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      throw new Error(
        payload.error || "No se pudo cargar el espacio desde Supabase.",
      );
    }
    const data = (await res.json()) as {
      exists?: boolean;
      workspace?: Workspace | null;
    };
    if (data.exists && data.workspace) {
      const remote = parseWorkspace(data.workspace);
      try {
        localStorage.setItem(WORKSPACE_KEY, JSON.stringify(remote));
      } catch (err) {
        console.warn("No se pudo cachear el workspace remoto:", err);
      }
      current = remote;
      damaged = false;
      failure = "";
      notify();
    } else if (!damaged) {
      await pushWorkspaceRemote(current);
    }
  } catch (err) {
    failure =
      err instanceof Error
        ? err.message
        : "Error al sincronizar el espacio con Supabase.";
    notify();
  }
}

export function initializeWorkspace() {
  if (typeof window === "undefined") return;
  if (!loaded) {
    loaded = true;
    try {
      const raw = localStorage.getItem(WORKSPACE_KEY);
      current = raw ? parseWorkspace(JSON.parse(raw)) : newWorkspace();
    } catch {
      damaged = true;
      failure =
        "No se pudo leer el espacio local. Descarga la copia original desde Ajustes antes de recuperar los datos.";
    }
    window.addEventListener("storage", (event) => {
      if (event.key !== WORKSPACE_KEY && event.key !== null) return;
      try {
        current = event.newValue
          ? parseWorkspace(JSON.parse(event.newValue))
          : newWorkspace();
        damaged = false;
        failure = "";
      } catch {
        damaged = true;
        failure =
          "La copia de otra pestaña es inválida. Recupera los datos desde Ajustes.";
      }
      notify();
    });
    window.addEventListener("pagehide", () => {
      if (pendingRemote) {
        const target = pendingRemote;
        pendingRemote = null;
        if (syncTimer) {
          clearTimeout(syncTimer);
          syncTimer = null;
        }
        void pushWorkspaceRemote(target, true).catch((err) => {
          console.warn("Error al sincronizar al salir:", err);
        });
      }
    });
    notify();
  }
  void hydrateRemoteWorkspace();
}

export function getWorkspace() {
  initializeWorkspace();
  return current;
}
export function getRawWorkspaceBackup(): string {
  initializeWorkspace();
  return localStorage.getItem(WORKSPACE_KEY) ?? JSON.stringify(current);
}

export function replaceWorkspace(data: Workspace) {
  initializeWorkspace();
  const next = parseWorkspace(data);
  try {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(next));
  } catch {
    throw new Error(
      "No hay espacio disponible. Exporta una copia o libera almacenamiento del navegador.",
    );
  }
  current = next;
  failure = "";
  damaged = false;
  notify();
  scheduleRemoteSync(next);
}

export function updateWorkspace(fn: (data: Workspace) => Workspace) {
  initializeWorkspace();
  if (damaged)
    throw new Error(
      "Recupera primero la copia local desde Ajustes. Se conserva el archivo original.",
    );
  replaceWorkspace(fn(structuredClone(current)));
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export function useWorkspace() {
  useEffect(initializeWorkspace, []);
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => EMPTY_WORKSPACE,
  );
}
export function useStorageError() {
  return useSyncExternalStore(
    subscribe,
    () => failure,
    () => "",
  );
}
export function download(
  data: Blob | string,
  name: string,
  type = "application/json",
) {
  const blob = typeof data === "string" ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
