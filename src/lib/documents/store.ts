import { deleteLocal, readLocal, writeLocal } from '@/lib/local/media';
import { loadPdfEngine, pdfOptions } from './pdf';
import { PDF_INDEX_KEY, parsePdfIndex, validatePdfFile, type Annotations, type PdfMeta } from './types';
const fileKey = (id: string) => `pdf:file:${id}`;
const annotationKey = (id: string) => `pdf:annotations:${id}`;
export function listPdfs(): PdfMeta[] {
  const raw = localStorage.getItem(PDF_INDEX_KEY);
  return raw ? parsePdfIndex(JSON.parse(raw)) : [];
}
function writeIndex(items: PdfMeta[]) {
  try { localStorage.setItem(PDF_INDEX_KEY, JSON.stringify(items)); }
  catch { throw new Error('No se pudo guardar el catálogo PDF. Libera espacio del navegador.'); }
  window.dispatchEvent(new Event('cc-pdfs-changed'));
}
export async function addPdf(file: File): Promise<PdfMeta> {
  await validatePdfFile(file);
  listPdfs();
  const pdfjs = await loadPdfEngine();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), ...pdfOptions });
  let pageCount: number;
  try { const pdf = await task.promise; pageCount = pdf.numPages; }
  catch { throw new Error('No se pudo abrir el PDF. Comprueba que no esté dañado ni protegido con contraseña.'); }
  finally { await task.destroy(); }
  const now = new Date().toISOString();
  const item: PdfMeta = { id: crypto.randomUUID(), title: file.name.replace(/\.pdf$/i, '') || 'Documento', filename: file.name, size: file.size, pageCount, favorite: false, createdAt: now, updatedAt: now };
  await writeLocal('files', fileKey(item.id), file);
  try { writeIndex([item, ...listPdfs()]); }
  catch (error) { await deleteLocal('files', fileKey(item.id)); throw error; }
  return item;
}
export function updatePdf(id: string, patch: Partial<Pick<PdfMeta, 'title' | 'favorite'>>) {
  const docs = listPdfs();
  if (!docs.some(item => item.id === id)) throw new Error('Este PDF ya no está en la biblioteca.');
  if (patch.title !== undefined && !patch.title.trim()) throw new Error('El título no puede estar vacío.');
  writeIndex(docs.map(item => item.id === id ? { ...item, ...patch, title: patch.title?.trim() ?? item.title, updatedAt: new Date().toISOString() } : item));
}
export async function loadPdf(id: string) {
  const meta = listPdfs().find(item => item.id === id);
  if (!meta) throw new Error('Este PDF ya no está en la biblioteca.');
  const blob = await readLocal<Blob>('files', fileKey(id));
  if (!blob) throw new Error('El archivo PDF no está disponible en este navegador.');
  const annotations = await readLocal<Annotations>('boards', annotationKey(id)) ?? {};
  return { meta, blob, annotations };
}
export async function savePdfAnnotations(id: string, annotations: Annotations) {
  if (!listPdfs().some(item => item.id === id)) throw new Error('El PDF fue eliminado en otra pestaña.');
  await writeLocal('boards', annotationKey(id), annotations);
}
export async function deletePdf(id: string) {
  const docs = listPdfs();
  writeIndex(docs.filter(item => item.id !== id));
  await Promise.all([deleteLocal('files', fileKey(id)), deleteLocal('boards', annotationKey(id))]);
}
export function downloadPdf(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
