import assert from "node:assert/strict";
import { test } from "node:test";
import { CaptureSession, captureError, recordingExtension } from "../src/lib/capture/session";
import { ConcurrentVideoChangeError, decodeNotesDoc, decodeVideos, filterVideos, normalizeTags, notesDocument, parseYouTubeId, validNoteHref, videoClock, videoMarks, writeVideos, type SavedVideo, type VideoNoteNode } from "../src/lib/videos/local";

const video: SavedVideo = { id: "abcdefghijk", title: "Vídeo de prueba", url: "https://www.youtube.com/watch?v=abcdefghijk", tags: ["Guion", "Vídeo"], notes: "Idea inicial", favorite: true, createdAt: "2026-01-01T12:00:00.000Z" };

test("YouTube admite los formatos previstos y rechaza dominios ajenos y protocolos activos", () => {
  for (const url of ["abcdefghijk", "https://youtu.be/abcdefghijk?t=42", "https://www.youtube.com/watch?v=abcdefghijk", "https://m.youtube.com/shorts/abcdefghijk", "https://youtube.com/live/abcdefghijk", "https://www.youtube-nocookie.com/embed/abcdefghijk"]) assert.equal(parseYouTubeId(url), video.id);
  for (const url of ["javascript:alert(1)", "https://youtube.com.evil.example/watch?v=abcdefghijk", "https://evil.example/abcdefghijk", "https://youtube.com@evil.example/watch?v=abcdefghijk", "https://user@youtube.com/watch?v=abcdefghijk", "https://youtube.com:8080/watch?v=abcdefghijk", "https://youtu.be/short", "https://youtube.com/playlist?list=abcdefghijk", "https://youtu.be/abcdefghijk/extra"]) assert.equal(parseYouTubeId(url), null);
});

test("el archivo empieza vacío y preserva títulos, etiquetas, notas y favoritos válidos", () => {
  assert.deepEqual(decodeVideos(null), []);
  assert.deepEqual(decodeVideos(JSON.stringify([video])), [video]);
  assert.deepEqual(normalizeTags("Guion, vídeo, guion, , Ideas"), ["Guion", "vídeo", "Ideas"]);
  assert.equal(filterVideos([video], "idea", "guion", true, true).length, 1);
  assert.equal(filterVideos([video], "ausente", "", false, false).length, 0);
});

test("los archivos corruptos o ambiguos se rechazan sin reconstruir datos ficticios", () => {
  for (const raw of ["{", "{}", "[null]", JSON.stringify([video, video]), JSON.stringify([{ ...video, url: "https://evil.example" }]), JSON.stringify([{ ...video, notes: 12 }]), JSON.stringify([{ ...video, tags: [null] }]), JSON.stringify([{ ...video, createdAt: "ayer" }])]) assert.throws(() => decodeVideos(raw));
});

test("guardar notas permite recuperarlas y nunca sobrescribe cambios de otra pestaña", () => {
  let raw: string | null = null;
  const storage = { getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; } };
  const first = writeVideos(storage, null, [video]);
  const next = writeVideos(storage, first, [{ ...video, notes: "Notas nuevas" }]);
  assert.equal(decodeVideos(next)[0].notes, "Notas nuevas");
  assert.throws(() => writeVideos(storage, first, [{ ...video, notes: "Notas antiguas" }]), ConcurrentVideoChangeError);
  assert.equal(decodeVideos(raw)[0].notes, "Notas nuevas");
});

test("agotarse la cuota no altera los vídeos que ya estaban guardados", () => {
  const original = JSON.stringify([video]);
  let writes = 0;
  const storage = { getItem: () => original, setItem: () => { ++writes; throw new DOMException("full", "QuotaExceededError"); } };
  assert.throws(() => writeVideos(storage, original, [{ ...video, notes: "Notas pendientes" }]), { name: "QuotaExceededError" });
  assert.equal(writes, 1);
  assert.equal(decodeVideos(storage.getItem())[0].notes, video.notes);
});

test("las notas antiguas se convierten en texto enriquecido sin interpretar HTML", () => {
  const doc = notesDocument({ notes: "<script>alert(1)</script>\nSegunda línea" });
  assert.equal(doc.content?.[0].content?.[0].text, "<script>alert(1)</script>");
  assert.equal(doc.content?.[1].content?.[0].text, "Segunda línea");
  assert.deepEqual(decodeNotesDoc(doc), doc);
});

test("las marcas, el formato y la posición se conservan al guardar y volver a abrir", () => {
  const notesDoc: VideoNoteNode = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "1:23", marks: [{ type: "link", attrs: { href: "#t=83" } }] }, { type: "text", text: " Una idea", marks: [{ type: "bold" }] }] }] };
  let raw: string | null = null;
  const storage = { getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; } };
  writeVideos(storage, null, [{ ...video, notesDoc, notes: "1:23 Una idea", positionSeconds: 83, durationSeconds: 160, boardId: "video-abcdefghijk" }]);
  const restored = decodeVideos(raw)[0];
  assert.equal(restored.positionSeconds, 83);
  assert.equal(restored.durationSeconds, 160);
  assert.equal(restored.boardId, "video-abcdefghijk");
  assert.deepEqual(videoMarks(restored.notesDoc!), [{ seconds: 83, label: "Una idea" }]);
  assert.equal(restored.notesDoc?.content?.[0].content?.[1].marks?.[0].type, "bold");
  assert.equal(videoClock(3661), "1:01:01");
  writeVideos(storage, raw, [{ ...restored, positionSeconds: 0 }]);
  assert.equal(decodeVideos(raw)[0].positionSeconds, 0);
});

test("las notas no admiten scripts, enlaces activos ni estructuras excesivamente profundas", () => {
  for (const href of ["javascript:alert(1)", "data:text/html,test", "https://user:pass@example.com"]) assert.equal(validNoteHref(href), false);
  assert.equal(validNoteHref("#t=83"), true);
  assert.equal(validNoteHref("https://example.com"), true);
  assert.throws(() => decodeNotesDoc({ type: "doc", content: [{ type: "script", text: "alert(1)" }] }));
  assert.throws(() => decodeNotesDoc({ type: "doc", content: [{ type: "text", text: "Texto fuera de párrafo" }] }));
  assert.throws(() => decodeNotesDoc({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "" }] }] }));
  assert.throws(() => decodeNotesDoc({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Enlace", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] }] }));
  let deep: VideoNoteNode = { type: "paragraph" };
  for (let i = 0; i < 40; ++i) deep = { type: "blockquote", content: [deep] };
  assert.throws(() => decodeNotesDoc({ type: "doc", content: [deep] }));
  assert.throws(() => decodeVideos(JSON.stringify([{ ...video, positionSeconds: -1 }])));
});

test("la extensión corresponde al tipo real y los errores de permisos son accionables", () => {
  assert.equal(recordingExtension("video/mp4;codecs=avc1"), "mp4");
  assert.equal(recordingExtension("video/webm;codecs=vp8,opus"), "webm");
  assert.equal(recordingExtension("video/unknown"), "bin");
  assert.match(captureError(new DOMException("denied", "NotAllowedError")), /permite el acceso/);
});

class FakeTrack extends EventTarget {
  readyState = "live";
  stop() { this.readyState = "ended"; }
  endSharing() { this.readyState = "ended"; this.dispatchEvent(new Event("ended")); }
}

class FakeRecorder {
  static isTypeSupported(type: string) { return type.startsWith("video/webm"); }
  state: RecordingState = "inactive";
  mimeType: string;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(_stream: MediaStream, options?: MediaRecorderOptions) { this.mimeType = options?.mimeType ?? "video/mp4"; }
  start() { this.state = "recording"; }
  pause() { this.state = "paused"; }
  resume() { this.state = "recording"; }
  stop() {
    this.state = "inactive";
    queueMicrotask(() => {
      this.ondataavailable?.({ data: new Blob(["recorded-content"], { type: this.mimeType }) });
      this.onstop?.();
    });
  }
}

async function withCapture(getDisplayMedia: () => Promise<MediaStream>, run: (session: CaptureSession) => Promise<void>) {
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const recorderDescriptor = Object.getOwnPropertyDescriptor(globalThis, "MediaRecorder");
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getDisplayMedia } } });
  Object.defineProperty(globalThis, "MediaRecorder", { configurable: true, value: FakeRecorder });
  const session = new CaptureSession();
  try { await run(session); }
  finally {
    session.stop();
    await Promise.resolve();
    session.clear();
    if (navigatorDescriptor) Object.defineProperty(globalThis, "navigator", navigatorDescriptor);
    else Reflect.deleteProperty(globalThis, "navigator");
    if (recorderDescriptor) Object.defineProperty(globalThis, "MediaRecorder", recorderDescriptor);
    else Reflect.deleteProperty(globalThis, "MediaRecorder");
  }
}

function makeStream() {
  const track = new FakeTrack();
  const stream = { getTracks: () => [track], getVideoTracks: () => [track], getAudioTracks: () => [] } as unknown as MediaStream;
  return { track, stream };
}

test("detener compartir entrega el último fragmento, libera pistas y conserva la descarga", async () => {
  const { track, stream } = makeStream();
  await withCapture(async () => stream, async (session) => {
    await session.start(true);
    assert.equal(session.getSnapshot().phase, "recording");
    assert.equal(session.getSnapshot().hasAudio, false);
    session.pause();
    assert.equal(session.getSnapshot().phase, "paused");
    session.resume();
    assert.equal(session.getSnapshot().phase, "recording");
    track.endSharing();
    await Promise.resolve();
    assert.equal(session.getSnapshot().phase, "ready");
    assert.equal(session.getSnapshot().stream, null);
    assert.equal(await session.getSnapshot().blob?.text(), "recorded-content");
    assert.match(session.getSnapshot().url ?? "", /^blob:/);
    session.stop();
    assert.equal(session.getSnapshot().phase, "ready");
    session.clear();
    assert.equal(session.getSnapshot().url, null);
  });
});

test("cancelar el selector pendiente descarta y libera el stream cuando llega", async () => {
  const { track, stream } = makeStream();
  let resolve: ((stream: MediaStream) => void) | undefined;
  await withCapture(() => new Promise<MediaStream>((done) => { resolve = done; }), async (session) => {
    const starting = session.start(false);
    assert.equal(session.getSnapshot().phase, "requesting");
    session.stop();
    resolve?.(stream);
    await starting;
    assert.equal(session.getSnapshot().phase, "idle");
    assert.equal(track.readyState, "ended");
    assert.equal(session.getSnapshot().stream, null);
  });
});

test("rechazar permisos deja repetir la captura sin pistas activas", async () => {
  await withCapture(async () => { throw new DOMException("denied", "NotAllowedError"); }, async (session) => {
    await session.start(false);
    assert.equal(session.getSnapshot().phase, "idle");
    assert.equal(session.getSnapshot().stream, null);
    assert.match(session.getSnapshot().error ?? "", /permite el acceso/);
  });
});
