import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSceneSaveQueue, createStoredBoard, deleteStoredBoard, parseBoardIndex, parseBoardScene, type BoardStorage, type BoardScene } from '../src/lib/boards/store';
const empty: BoardScene = { elements: [], appState: {}, files: {} };
function fixture(raw: string | null = null) {
  const scenes = new Map<string, unknown>(); let value = raw; let quota = false;
  const storage: BoardStorage = {
    getIndex: () => value,
    setIndex: next => { if (quota) throw new Error('QuotaExceeded'); value = next; },
    readScene: async id => scenes.get(id),
    writeScene: async (id,scene) => { scenes.set(id,scene); },
    deleteScene: async id => { scenes.delete(id); },
  };
  return { storage, scenes, raw: () => value, quota: () => { quota = true; } };
}
test('corrupt board indexes are preserved and block creation', async () => {
  for (const raw of ['null','{}','[null]','broken','[{"id":"x"}]']) {
    const f = fixture(raw);
    assert.throws(() => parseBoardIndex(raw));
    await assert.rejects(createStoredBoard(f.storage,'new','New'));
    assert.equal(f.raw(),raw); assert.equal(f.scenes.size,0);
  }
});
test('board creation rolls back only its newly created scene when catalog quota fails', async () => {
  const f = fixture('[]'); f.quota();
  await assert.rejects(createStoredBoard(f.storage,'new','New'));
  assert.equal(f.scenes.size,0); assert.equal(f.raw(),'[]');
  f.scenes.set('existing',empty);
  await assert.rejects(createStoredBoard(f.storage,'existing','Existing'));
  assert.equal(f.scenes.get('existing'),empty);
});
test('deletion preserves original scene when catalog write fails', async () => {
  const f=fixture(); await createStoredBoard(f.storage,'own','Own'); f.quota();
  const original=f.scenes.get('own');
  await assert.rejects(deleteStoredBoard(f.storage,'own'));
  assert.equal(f.scenes.get('own'),original); assert.equal(parseBoardIndex(f.raw()).length,1);
});
test('scene import rejects malformed geometry, active links, invalid zoom and files', () => {
  assert.deepEqual(parseBoardScene(empty),empty);
  const rect={id:'a',type:'rectangle',x:0,y:0,width:20,height:30};
  assert.equal(parseBoardScene({...empty,elements:[rect]}).elements.length,1);
  for (const scene of [null,{elements:[null]}, {...empty,elements:[{...rect,x:Infinity}]}, {...empty,elements:[{...rect,link:'javascript:alert(1)'}]}, {...empty,files:{x:{id:'x',dataURL:'https://remote/image.png',mimeType:'image/png'}}}, {...empty,appState:{zoom:{value:-1}}}]) assert.throws(()=>parseBoardScene(scene));
});
test('save queue never reports saved before the latest scene is committed', async () => {
  const deferred: (()=>void)[]=[]; const states: boolean[]=[]; const writes: BoardScene[]=[];
  const queue=createSceneSaveQueue(scene=>new Promise<void>(resolve=>{writes.push(scene);deferred.push(resolve)}),(saved)=>states.push(saved));
  const first={...empty,appState:{scrollX:1}}, last={...empty,appState:{scrollX:2}};
  queue.push(first); queue.push(last);
  await new Promise(resolve=>setImmediate(resolve)); deferred.shift()!();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(queue.dirty,true); assert.equal(states.includes(true),false);
  deferred.shift()!(); await queue.flush();
  assert.equal(queue.dirty,false); assert.deepEqual(writes,[first,last]); assert.equal(states.at(-1),true);
});
test('failed scene save remains dirty and can be retried without losing the latest scene', async () => {
  let fail=true; let saved: BoardScene|undefined;
  const queue=createSceneSaveQueue(async scene=>{if(fail)throw new Error('QuotaExceeded');saved=scene},()=>undefined);
  queue.push(empty); await assert.rejects(queue.flush()); assert.equal(queue.dirty,true);
  fail=false;queue.push(empty);await queue.flush();assert.equal(queue.dirty,false);assert.equal(saved,empty);
});

test('unchanged Excalidraw callbacks cannot restart saving while pending or after confirmation', async () => {
  let release: (() => void) | undefined;
  let writes = 0;
  const states: boolean[] = [];
  const queue = createSceneSaveQueue(() => { writes++; return new Promise<void>(resolve => { release = resolve; }); }, saved => states.push(saved));
  queue.push(empty);
  queue.push(structuredClone(empty));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(writes, 1);
  assert.deepEqual(states, [false]);
  release!();
  await queue.flush();
  for (let i = 0; i < 10; i++) queue.push(structuredClone(empty));
  await queue.flush();
  assert.equal(writes, 1);
  assert.equal(queue.dirty, false);
  assert.deepEqual(states, [false, true]);
});

test('deduplication still persists real viewport, element and file changes', async () => {
  const written: BoardScene[] = [];
  const queue = createSceneSaveQueue(async scene => { written.push(scene); }, () => undefined);
  const rectangle = { id: 'rect', type: 'rectangle', x: 1, y: 1, width: 10, height: 20 };
  const drawn = parseBoardScene({ ...empty, elements: [rectangle] });
  const moved = parseBoardScene({ ...empty, elements: [{ ...rectangle, x: 2 }] });
  const panned = { ...moved, appState: { scrollX: 20 } };
  const withFile = parseBoardScene({ ...panned, files: { image: { id: 'image', dataURL: 'data:image/png;base64,AAAA', mimeType: 'image/png' } } });
  for (const scene of [empty, drawn, moved, panned, withFile]) { queue.push(scene); await queue.flush(); }
  assert.deepEqual(written, [empty, drawn, moved, panned, withFile]);
});
