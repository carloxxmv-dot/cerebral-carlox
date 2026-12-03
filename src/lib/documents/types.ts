export type FreeStroke = { tool: 'hl' | 'pen'; color: string; size: number; pts: [number, number][] };
export type UnderlineStroke = { tool: 'underline'; color: string; size: number; style: 'straight' | 'wavy'; y: number; x0: number; x1: number };
export type Stroke = FreeStroke | UnderlineStroke;
export type Annotations = Record<string, Stroke[]>;
export interface PdfMeta {
  id: string;
  title: string;
  filename: string;
  size: number;
  pageCount: number;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}
export const PDF_INDEX_KEY = 'cc-pdfs-index';
export const MAX_PDF_BYTES = 100 * 1024 * 1024;
export function parsePdfIndex(value: unknown): PdfMeta[] {
  if (!Array.isArray(value)) throw new Error('El catálogo PDF no es válido. Se ha conservado sin cambios.');
  const ids = new Set<string>();
  return value.map(item => {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !/^[a-zA-Z0-9-]+$/.test(item.id) || ids.has(item.id)
      || typeof item.title !== 'string' || !item.title.trim() || typeof item.filename !== 'string'
      || typeof item.favorite !== 'boolean' || !Number.isSafeInteger(item.size) || item.size < 1
      || !Number.isSafeInteger(item.pageCount) || item.pageCount < 1
      || typeof item.createdAt !== 'string' || !Number.isFinite(Date.parse(item.createdAt))
      || typeof item.updatedAt !== 'string' || !Number.isFinite(Date.parse(item.updatedAt))) {
      throw new Error('El catálogo PDF no es válido. Se ha conservado sin cambios.');
    }
    ids.add(item.id);
    return { id: item.id, title: item.title, filename: item.filename, size: item.size, pageCount: item.pageCount, favorite: item.favorite, createdAt: item.createdAt, updatedAt: item.updatedAt };
  });
}
export async function validatePdfFile(file: File) {
  if (file.size > MAX_PDF_BYTES) throw new Error('El PDF supera 100 MB.');
  const header = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  if (String.fromCharCode(...header) !== '%PDF-') throw new Error('El archivo no es un PDF válido.');
}
