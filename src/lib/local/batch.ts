import { NETWORKS, type Network, type Post } from "./model";
export interface BatchRow {
  id: string;
  title: string;
  caption: string;
  at: string;
  mediaIds: string[];
}
export interface BatchDraft {
  brandId: string;
  networks: Network[];
  format: Post["format"];
  rows: BatchRow[];
}
export function parseBatchDraft(raw: string): BatchDraft {
  const p = JSON.parse(raw);
  const formats = ["post", "reel", "story", "carousel", "video", "pin"];
  if (
    !p ||
    typeof p !== "object" ||
    typeof p.brandId !== "string" ||
    !Array.isArray(p.networks) ||
    p.networks.length > NETWORKS.length ||
    !p.networks.every((n: unknown) => NETWORKS.includes(n as Network)) ||
    new Set(p.networks).size !== p.networks.length ||
    !formats.includes(p.format) ||
    !Array.isArray(p.rows) ||
    p.rows.length > 500 ||
    !p.rows.every((r: unknown) => {
      if (!r || typeof r !== "object") return false;
      const row = r as BatchRow;
      return (
        [row.id, row.title, row.caption, row.at].every(
          (v) => typeof v === "string",
        ) &&
        !!row.id &&
        Array.isArray(row.mediaIds) &&
        row.mediaIds.length <= 100 &&
        row.mediaIds.every((v) => typeof v === "string" && !!v) &&
        (!row.at || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(row.at))
      );
    }) ||
    new Set(p.rows.map((r: BatchRow) => r.id)).size !== p.rows.length
  )
    throw new Error(
      "El borrador del lote no es válido. Conserva su copia antes de descartarlo.",
    );
  return p as BatchDraft;
}
