"use client";

import { createSupabaseBrowserClient } from "./client";
import { getSupabaseConfig } from "./config";

let orgPromise: Promise<string | null> | null = null;

export function isRemoteSyncEnabled(): boolean {
  return typeof window !== "undefined" && Boolean(getSupabaseConfig());
}

export async function getClientOrganizationId(): Promise<string | null> {
  if (!isRemoteSyncEnabled()) return null;
  if (!orgPromise) {
    orgPromise = fetch("/api/workspace/org")
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { organizationId?: string };
        return typeof data.organizationId === "string"
          ? data.organizationId
          : null;
      })
      .catch((err: unknown) => {
        console.warn("No se pudo obtener la organización activa.", err);
        return null;
      });
  }
  const orgId = await orgPromise;
  if (!orgId) {
    orgPromise = null;
  }
  return orgId;
}

export async function uploadBlobToStorage(
  objectKey: string,
  blob: Blob,
): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    throw new Error("Supabase no está configurado.");
  }

  const { error } = await supabase.storage
    .from("media")
    .upload(objectKey, blob, {
      upsert: true,
      contentType: blob.type || "application/octet-stream",
    });

  if (error) {
    throw new Error(`Error al subir el archivo a Supabase: ${error.message}`);
  }
}
