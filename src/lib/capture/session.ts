export type CapturePhase = "idle" | "requesting" | "recording" | "paused" | "stopping" | "ready";

export interface CaptureState {
  phase: CapturePhase;
  stream: MediaStream | null;
  blob: Blob | null;
  url: string | null;
  elapsedMs: number;
  hasAudio: boolean;
  downloaded: boolean;
  error: string | null;
}

const EMPTY: CaptureState = { phase: "idle", stream: null, blob: null, url: null, elapsedMs: 0, hasAudio: false, downloaded: false, error: null };
const MIME_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
const MAX_BYTES = 512 * 1024 * 1024;

export function recordingExtension(mimeType: string): string {
  if (mimeType.startsWith("video/mp4")) return "mp4";
  if (mimeType.startsWith("video/webm")) return "webm";
  if (mimeType.startsWith("video/quicktime")) return "mov";
  return "bin";
}

export function captureError(error: unknown): string {
  const name = error && typeof error === "object" && "name" in error ? String(error.name) : "";
  if (name === "NotAllowedError") return "No se ha compartido ninguna pantalla. Vuelve a grabar y permite el acceso en el navegador o en los ajustes del sistema.";
  if (name === "NotFoundError") return "No hay ninguna pantalla disponible para compartir.";
  if (name === "NotReadableError") return "No se puede leer esa pantalla. Revisa el permiso de grabación del sistema y vuelve a intentarlo.";
  if (name === "AbortError") return "Se ha cancelado la selección de pantalla. Puedes volver a intentarlo.";
  return "No se ha podido iniciar la grabación. Prueba con otra pestaña o con un navegador de escritorio actualizado.";
}

export class CaptureSession {
  private state: CaptureState = EMPTY;
  private listeners = new Set<() => void>();
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private size = 0;
  private generation = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private accumulatedMs = 0;
  private unloadAttached = false;

  getSnapshot = (): CaptureState => this.state;
  getServerSnapshot = (): CaptureState => EMPTY;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private beforeUnload = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = "";
  };

  private update(patch: Partial<CaptureState>) {
    this.state = { ...this.state, ...patch };
    const needsWarning = ["recording", "paused", "stopping"].includes(this.state.phase) || Boolean(this.state.blob);
    if (typeof window !== "undefined" && needsWarning !== this.unloadAttached) {
      if (needsWarning) window.addEventListener("beforeunload", this.beforeUnload);
      else window.removeEventListener("beforeunload", this.beforeUnload);
      this.unloadAttached = needsWarning;
    }
    this.listeners.forEach((listener) => listener());
  }

  private clearTimer() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private stopTracks() {
    this.state.stream?.getTracks().forEach((track) => track.stop());
  }

  private elapsed() {
    return this.accumulatedMs + (this.state.phase === "recording" ? performance.now() - this.startedAt : 0);
  }

  async start(audio: boolean) {
    if (!["idle", "ready"].includes(this.state.phase)) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === "undefined") {
      this.update({ error: "Este navegador no permite grabar la pantalla. Abre esta página con HTTPS en un navegador de escritorio compatible." });
      return;
    }
    const generation = ++this.generation;
    const previousPhase = this.state.blob ? "ready" : "idle";
    this.update({ phase: "requesting", error: null });
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio });
      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      if (!stream.getVideoTracks().some((track) => track.readyState === "live")) {
        throw new DOMException("No live video track", "NotReadableError");
      }
      const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      this.recorder = recorder;
      this.chunks = [];
      this.size = 0;
      this.accumulatedMs = 0;
      recorder.ondataavailable = (event) => {
        if (event.data.size) {
          this.chunks.push(event.data);
          this.size += event.data.size;
          if (this.size >= MAX_BYTES && recorder.state !== "inactive") {
            this.update({ error: "Se ha detenido al alcanzar 512 MB. Descarga esta parte y empieza otra grabación." });
            this.stop();
          }
        }
      };
      recorder.onstop = () => {
        this.clearTimer();
        stream?.getTracks().forEach((track) => track.stop());
        const type = recorder.mimeType || this.chunks.find((part) => part.type)?.type || "application/octet-stream";
        const blob = new Blob(this.chunks, { type });
        this.chunks = [];
        this.recorder = null;
        if (this.state.url) URL.revokeObjectURL(this.state.url);
        if (blob.size) this.update({ phase: "ready", stream: null, blob, url: URL.createObjectURL(blob), downloaded: false });
        else this.update({ phase: "idle", stream: null, blob: null, url: null, error: "La grabación no contiene datos. Comparte una pantalla e inténtalo otra vez." });
      };
      recorder.onerror = () => {
        this.update({ error: "El navegador ha interrumpido la grabación. Se conserva el contenido recibido para descargarlo." });
        this.stop();
      };
      stream.getVideoTracks().forEach((track) => track.addEventListener("ended", () => this.stop(), { once: true }));
      recorder.start(1000);
      if (this.state.url) URL.revokeObjectURL(this.state.url);
      this.startedAt = performance.now();
      this.update({ phase: "recording", stream, blob: null, url: null, elapsedMs: 0, hasAudio: stream.getAudioTracks().length > 0, downloaded: false });
      this.timer = setInterval(() => this.update({ elapsedMs: this.elapsed() }), 250);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      if (generation === this.generation) {
        this.recorder = null;
        this.update({ phase: previousPhase, stream: null, error: captureError(error) });
      }
    }
  }

  pause() {
    if (this.recorder?.state !== "recording") return;
    try {
      this.recorder.pause();
      this.accumulatedMs = this.elapsed();
      this.update({ phase: "paused", elapsedMs: this.accumulatedMs });
    } catch {
      this.update({ error: "No se ha podido pausar. Puedes detener y descargar la grabación." });
    }
  }

  resume() {
    if (this.recorder?.state !== "paused") return;
    try {
      this.recorder.resume();
      this.startedAt = performance.now();
      this.update({ phase: "recording" });
    } catch {
      this.update({ error: "No se ha podido continuar. Puedes detener y descargar la grabación." });
    }
  }

  stop() {
    if (this.state.phase === "requesting") {
      ++this.generation;
      this.update({ phase: this.state.blob ? "ready" : "idle" });
      return;
    }
    if (!this.recorder || this.state.phase === "stopping" || this.recorder.state === "inactive") return;
    const elapsedMs = this.elapsed();
    this.clearTimer();
    this.update({ phase: "stopping", elapsedMs });
    this.recorder.stop();
    this.stopTracks();
  }

  markDownloadRequested() {
    this.update({ downloaded: true });
  }

  clear() {
    if (!["idle", "ready"].includes(this.state.phase)) return;
    if (this.state.url) URL.revokeObjectURL(this.state.url);
    this.update(EMPTY);
  }
}

export const captureSession = new CaptureSession();
