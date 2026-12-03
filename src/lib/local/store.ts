"use client";
import { useEffect, useSyncExternalStore } from "react";
import {
  EMPTY_WORKSPACE,
  newWorkspace,
  parseWorkspace,
  type Workspace,
} from "./model";

export const WORKSPACE_KEY = "cc-workspace-v1";
let current: Workspace = EMPTY_WORKSPACE;
let loaded = false;
let failure = "";
let damaged = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

export function initializeWorkspace() {
  if (loaded || typeof window === "undefined") return;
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
  notify();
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
