import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { AppState, BinaryFiles } from '@excalidraw/excalidraw/types';
export const BOARD_INDEX_KEY = 'cc-boards-index';
export interface BoardMeta { id: string; title: string; updatedAt: string }
export interface BoardScene { elements: readonly ExcalidrawElement[]; appState: Partial<AppState>; files: BinaryFiles }
export interface BoardStorage {
  getIndex(): string | null;
  setIndex(value: string): void;
  readScene(id: string): Promise<unknown>;
  writeScene(id: string, scene: BoardScene): Promise<void>;
  deleteScene(id: string): Promise<void>;
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const validId = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,200}$/.test(value);
export function parseBoardIndex(raw: string | null): BoardMeta[] {
  if (raw === null) return [];
  try {
    const rows: unknown = JSON.parse(raw);
    if (!Array.isArray(rows)) throw new Error();
    const ids = new Set<string>();
    return rows.map(row => {
      if (!record(row) || !validId(row.id) || ids.has(row.id) || typeof row.title !== 'string' || row.title.length > 1000 || typeof row.updatedAt !== 'string' || !Number.isFinite(Date.parse(row.updatedAt))) throw new Error();
      ids.add(row.id);
      return {id: row.id, title: row.title, updatedAt: row.updatedAt};
    });
  } catch { throw new Error('El índice de pizarras está dañado. Descarga el índice original antes de recuperarlo. Se conservan las escenas.'); }
}
export function parseBoardScene(value: unknown): BoardScene {
  if (!record(value) || !Array.isArray(value.elements) || value.elements.length > 20000 || !record(value.appState ?? {}) || !record(value.files ?? {})) throw new Error('La escena de la pizarra no es válida.');
  const types = new Set(['selection', 'rectangle', 'diamond', 'ellipse', 'text', 'image', 'line', 'arrow', 'freedraw', 'frame', 'magicframe', 'embeddable', 'iframe']);
  const ids = new Set<string>();
  for (const element of value.elements) {
    if (!record(element) || !validId(element.id) || ids.has(element.id) || !types.has(String(element.type)) || !['x','y','width','height'].every(key => typeof element[key] === 'number' && Number.isFinite(element[key]) && Math.abs(element[key] as number) <= 1e7)) throw new Error('La pizarra contiene elementos inválidos.');
    if (element.link != null && (typeof element.link !== 'string' || !/^(https?:\/\/|mailto:)/i.test(element.link))) throw new Error('La pizarra contiene un enlace no permitido.');
    if (element.type === 'text' && typeof element.text !== 'string') throw new Error('La pizarra contiene texto inválido.');
    if (['line','arrow','freedraw'].includes(String(element.type)) && (!Array.isArray(element.points) || element.points.some(point => !Array.isArray(point) || point.length !== 2 || point.some(n => typeof n !== 'number' || !Number.isFinite(n))))) throw new Error('La pizarra contiene trazos inválidos.');
    ids.add(element.id);
  }
  const files = value.files ?? {};
  if (!record(files) || Object.keys(files).length > 1000) throw new Error('Los archivos de la pizarra no son válidos.');
  for (const [id, file] of Object.entries(files)) {
    if (!validId(id) || !record(file) || typeof file.dataURL !== 'string' || !/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(file.dataURL) || file.id !== id || typeof file.mimeType !== 'string') throw new Error('La pizarra contiene una imagen no válida.');
  }
  const state = value.appState as Partial<AppState> | undefined;
  if (state?.zoom && (!record(state.zoom) || typeof state.zoom.value !== 'number' || !Number.isFinite(state.zoom.value) || state.zoom.value <= 0 || state.zoom.value > 30)) throw new Error('El zoom de la pizarra no es válido.');
  const appState: Partial<AppState> = {};
  if (state?.viewBackgroundColor && typeof state.viewBackgroundColor === 'string') appState.viewBackgroundColor = state.viewBackgroundColor;
  if (typeof state?.scrollX === 'number' && Number.isFinite(state.scrollX)) appState.scrollX = state.scrollX;
  if (typeof state?.scrollY === 'number' && Number.isFinite(state.scrollY)) appState.scrollY = state.scrollY;
  if (state?.zoom) appState.zoom = state.zoom;
  if (state?.theme === 'light' || state?.theme === 'dark') appState.theme = state.theme;
  return { elements: value.elements as ExcalidrawElement[], appState, files: files as BinaryFiles };
}
export function readBoardIndex(storage: BoardStorage) { return parseBoardIndex(storage.getIndex()); }
export function writeBoardIndex(storage: BoardStorage, rows: BoardMeta[]) {
  readBoardIndex(storage);
  try { storage.setIndex(JSON.stringify(parseBoardIndex(JSON.stringify(rows)))); }
  catch (error) { throw new Error(`No se pudo guardar el índice de pizarras. ${error instanceof Error ? error.message : 'Comprueba el espacio del navegador.'}`); }
}
export async function createStoredBoard(storage: BoardStorage, id: string, title: string, scene: BoardScene = { elements: [], appState: {}, files: {} }): Promise<BoardMeta> {
  const existing = readBoardIndex(storage).find(board => board.id === id);
  if (existing) return existing;
  if (!validId(id)) throw new Error('El identificador de pizarra no es válido.');
  const parsed = parseBoardScene(scene);
  const old = await storage.readScene(id);
  const createdScene = old === undefined;
  if (createdScene) await storage.writeScene(id, parsed);
  const board = { id, title: title.trim().slice(0,1000) || 'Pizarra sin título', updatedAt: new Date().toISOString() };
  try { writeBoardIndex(storage, [board, ...readBoardIndex(storage)]); }
  catch (error) { if (createdScene) await storage.deleteScene(id); throw error; }
  return board;
}
export async function deleteStoredBoard(storage: BoardStorage, id: string) {
  const rows = readBoardIndex(storage);
  writeBoardIndex(storage, rows.filter(board => board.id !== id));
  try { await storage.deleteScene(id); }
  catch (error) {
    const current = readBoardIndex(storage);
    const removed = rows.find(board => board.id === id);
    if (removed && !current.some(board => board.id === id)) writeBoardIndex(storage, [removed, ...current]);
    throw error;
  }
}

export function createSceneSaveQueue(write: (scene: BoardScene) => Promise<void>, onState: (saved: boolean, error: string) => void) {
  let revision = 0;
  let committed = 0;
  let tail = Promise.resolve();
  let lastSnapshot = '';
  let failed = false;
  return {
    push(scene: BoardScene) {
      const serialized = JSON.stringify(scene);
      if (serialized === lastSnapshot && !failed) return;
      lastSnapshot = serialized;
      failed = false;
      const own = ++revision;
      onState(false, '');
      tail = tail.catch(() => undefined).then(() => write(scene)).then(() => {
        committed = own;
        if (own === revision) onState(true, '');
      }).catch(error => { if (own === revision) { failed = true; onState(false, error instanceof Error ? error.message : 'No se pudo guardar la pizarra.'); } throw error; });
      void tail.catch(() => undefined);
    },
    async flush() { let current; do { current = tail; await current; } while (tail !== current); },
    get dirty() { return committed !== revision; },
  };
}
