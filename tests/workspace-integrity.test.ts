import assert from 'node:assert/strict';
import test from 'node:test';
import { newWorkspace, validatePost, parseWorkspace, removeDemo, type Brand, type Post } from '../src/lib/local/model';

const brand: Brand = { id: 'my-brand', isDemo: false, name: 'Mi marca', color: '#336699', handle: '', timezone: 'Europe/Madrid' };
const post: Post = { id: 'my-post', isDemo: false, brandId: brand.id, title: 'Mi publicación', caption: 'Texto propio', network: 'pinterest', format: 'post', status: 'draft', scheduledAt: '', mediaIds: [], publishedUrl: '', tags: [], createdAt: '2026-12-03T12:00:00Z', updatedAt: '2026-12-03T12:00:00Z' };

test('removing demonstration keeps authored content and its brand', () => {
  const state = newWorkspace();
  state.brands = [{ ...brand, isDemo: true }];
  state.selectedBrandId = brand.id;
  state.posts = [post, { ...post, id: 'demo-post', isDemo: true }];
  const cleaned = parseWorkspace(removeDemo(state));
  assert.deepEqual(cleaned.posts, [post]);
  assert.equal(cleaned.brands[0].isDemo, false);
  assert.equal(cleaned.selectedBrandId, brand.id);
  assert.equal(cleaned.agents.length, 0);
  assert.equal(cleaned.skills.length, 0);
  assert.equal(state.brands[0].isDemo, true);
});

test('removing an unused demonstration brand repairs the selection', () => {
  const state = newWorkspace();
  state.brands = [{ ...brand, isDemo: true }];
  state.selectedBrandId = brand.id;
  assert.equal(parseWorkspace(removeDemo(state)).selectedBrandId, '');
});

test('imports reject orphaned content, broken selection and invalid zones', () => {
  const state = newWorkspace();
  state.posts = [post];
  assert.throws(() => parseWorkspace(state), /sin su marca/);
  state.posts = [];
  state.selectedBrandId = 'missing';
  assert.throws(() => parseWorkspace(state), /seleccionada/);
  state.selectedBrandId = '';
  state.brands = [{ ...brand, timezone: 'Wrong/Zone' }];
  assert.throws(() => parseWorkspace(state), /zona horaria/);
});

test('manual metrics distinguish impossible dates and invalid measurements', () => {
  const state = newWorkspace();
  state.brands = [brand];
  state.metrics = [{ id: 'metric', isDemo: false, brandId: brand.id, date: '2026-02-31', network: 'instagram', reach: 10, impressions: 12, likes: 1, comments: 0, saves: 0, followers: 20, source: 'manual' }];
  assert.throws(() => parseWorkspace(state), /Métrica inválida/);
  state.metrics[0].date = '2026-02-28';
  state.metrics[0].likes = 0.5;
  assert.throws(() => parseWorkspace(state), /enteros/);
  state.metrics[0].likes = 1;
  assert.equal(parseWorkspace(state).metrics[0].date, '2026-02-28');
});

test('retention cannot manufacture a rate above one hundred percent', () => {
  const state = newWorkspace();
  state.brands = [brand];
  state.hooks = [{ id: 'hook', isDemo: false, brandId: brand.id, title: 'Prueba', a: 'A', b: 'B', impressionsA: 10, retainedA: 11, impressionsB: 10, retainedB: 2, notes: '' }];
  assert.throws(() => parseWorkspace(state), /retención/);
});

test('damaged storage is preserved until explicit recovery; quota failure does not alter memory', async () => {
  let saved = '{datos dañados';
  let quota = false;
  const handlers: Array<(event: { key: string; newValue: string | null }) => void> = [];
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { addEventListener: (_: string, handler: typeof handlers[number]) => handlers.push(handler) } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => saved, setItem: (_: string, data: string) => { if (quota) throw new Error('QuotaExceeded'); saved = data; } } });
  const storage = await import('../src/lib/local/store');
  storage.initializeWorkspace();
  assert.equal(storage.getRawWorkspaceBackup(), '{datos dañados');
  assert.throws(() => storage.updateWorkspace(data => ({ ...data, displayName: 'Cambiar' })), /Recupera primero/);
  assert.equal(saved, '{datos dañados');
  storage.replaceWorkspace(newWorkspace());
  storage.updateWorkspace(data => ({ ...data, displayName: 'Mi nombre' }));
  assert.equal(storage.getWorkspace().displayName, 'Mi nombre');
  quota = true;
  assert.throws(() => storage.updateWorkspace(data => ({ ...data, displayName: 'No guardado' })), /espacio/);
  assert.equal(storage.getWorkspace().displayName, 'Mi nombre');
  quota = false;
  handlers[0]({ key: storage.WORKSPACE_KEY, newValue: 'malformado' });
  assert.throws(() => storage.updateWorkspace(data => data), /Recupera primero/);
  delete (globalThis as Record<string, unknown>).window;
  delete (globalThis as Record<string, unknown>).localStorage;
});


test('scheduled posts require a real local date and bounded time', () => {
  for (const scheduledAt of ['2026', '2026-02-31T12:00', '2026-01-01T24:00', '2026-01-01T12:60', '2026-01-01T12:30:60', '2026-01-01T12:30Z', '']) {
    assert.notEqual(validatePost({ ...post, status: 'planned', scheduledAt }), null);
  }
  assert.equal(validatePost({ ...post, status: 'planned', scheduledAt: '2028-02-29T12:30' }), null);
  assert.equal(validatePost({ ...post, status: 'planned', scheduledAt: '2028-02-29T12:30:59' }), null);
  assert.equal(validatePost({ ...post, status: 'draft', scheduledAt: '' }), null);
  assert.equal(validatePost({ ...post, status: 'manualPublished', scheduledAt: '', publishedUrl: 'https://example.com/post' }), null);
  assert.notEqual(validatePost({ ...post, status: 'draft', scheduledAt: '2026' }), null);
});
