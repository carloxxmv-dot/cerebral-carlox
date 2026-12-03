"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Download,
  Monitor,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button, Card, PageHeader } from "@/components/bc";
import { captureSession, recordingExtension } from "@/lib/capture/session";

function clock(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1000);
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

export default function CapturePage() {
  const state = useSyncExternalStore(
    captureSession.subscribe,
    captureSession.getSnapshot,
    captureSession.getServerSnapshot,
  );
  const videoRef = useRef<HTMLVideoElement>(null);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const active = state.phase === "recording" || state.phase === "paused";

  useEffect(() => {
    setSupported(
      window.isSecureContext &&
        typeof navigator.mediaDevices?.getDisplayMedia === "function" &&
        typeof MediaRecorder !== "undefined",
    );
    return () => captureSession.stop();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = state.stream;
    if (state.stream) void video.play().catch(() => undefined);
    return () => {
      video.srcObject = null;
    };
  }, [state.stream]);

  const download = () => {
    if (!state.url || !state.blob) return;
    const link = document.createElement("a");
    link.href = state.url;
    link.download = `captura-${new Date().toISOString().replace(/[:.]/g, "-")}.${recordingExtension(state.blob.type)}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    captureSession.markDownloadRequested();
  };

  return (
    <div className="space-y-4">
      <PageHeader display title="Captura" />
      <p className="max-w-[65ch] text-meta text-text-muted">
        La grabación permanece en esta pestaña hasta que la recargues o cierres.
        Descarga el archivo para conservarlo o compartirlo.
      </p>
      {supported === false && (
        <p
          role="alert"
          className="rounded-card bg-surface-panel p-panel text-ink-orange"
        >
          La grabación de pantalla no está disponible aquí. Abre la web con
          HTTPS en un navegador de escritorio compatible.
        </p>
      )}
      {state.error && (
        <p
          role="alert"
          className="rounded-card bg-surface-panel p-panel text-ink-red"
        >
          {state.error}
        </p>
      )}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="font-mono text-kpi tabular-nums"
              aria-label="Tiempo grabado"
            >
              {clock(state.elapsedMs)}
            </span>
            <span
              role="status"
              className={
                state.phase === "recording" ? "text-ink-red" : "text-text-muted"
              }
            >
              {state.phase === "recording"
                ? "Grabando"
                : state.phase === "paused"
                  ? "En pausa"
                  : state.phase === "requesting"
                    ? "Elige qué compartir"
                    : state.phase === "stopping"
                      ? "Preparando archivo…"
                      : state.phase === "ready"
                        ? "Grabación lista"
                        : "Sin grabación"}
            </span>
            {(active || state.phase === "ready") && (
              <span className="flex items-center gap-2 text-meta text-text-muted">
                {state.hasAudio ? (
                  <Volume2 size={16} aria-hidden="true" />
                ) : (
                  <VolumeX size={16} aria-hidden="true" />
                )}
                {state.hasAudio ? "Con audio compartido" : "Sin audio"}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {state.phase === "idle" && (
              <Button
                variant="primary"
                disabled={!supported}
                leading={<Monitor size={16} aria-hidden="true" />}
                onClick={() => void captureSession.start(includeAudio)}
              >
                Grabar pantalla
              </Button>
            )}
            {state.phase === "requesting" && (
              <Button onClick={() => captureSession.stop()}>
                Cancelar selección
              </Button>
            )}
            {state.phase === "recording" && (
              <Button
                leading={<Pause size={16} aria-hidden="true" />}
                onClick={() => captureSession.pause()}
              >
                Pausar
              </Button>
            )}
            {state.phase === "paused" && (
              <Button
                leading={<Play size={16} aria-hidden="true" />}
                onClick={() => captureSession.resume()}
              >
                Continuar
              </Button>
            )}
            {active && (
              <Button
                variant="primary"
                leading={<Square size={16} aria-hidden="true" />}
                onClick={() => captureSession.stop()}
              >
                Detener
              </Button>
            )}
            {state.phase === "ready" && (
              <Button
                variant="primary"
                leading={<Download size={16} aria-hidden="true" />}
                onClick={download}
              >
                Descargar{" "}
                {state.blob
                  ? recordingExtension(state.blob.type).toUpperCase()
                  : "vídeo"}
              </Button>
            )}
          </div>
        </div>
        {state.phase === "idle" && (
          <label className="flex min-h-11 items-center gap-2 text-control">
            <input
              type="checkbox"
              checked={includeAudio}
              onChange={(event) => setIncludeAudio(event.target.checked)}
              className="h-4 w-4 accent-current"
            />
            Incluir audio de la pestaña o del sistema, si está disponible
          </label>
        )}
        <div className="aspect-video overflow-hidden rounded-control bg-surface-inset">
          {state.stream ? (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              aria-label="Pantalla compartida en directo"
              className="h-full w-full object-contain"
            />
          ) : state.url ? (
            <video
              key={state.url}
              src={state.url}
              controls
              playsInline
              aria-label="Reproducir grabación"
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-panel text-center text-text-muted">
              <Monitor size={40} strokeWidth={1} aria-hidden="true" />
              <p>
                {state.phase === "stopping"
                  ? "Preparando la grabación para descargar"
                  : "Selecciona una pantalla, ventana o pestaña"}
              </p>
            </div>
          )}
        </div>
        {state.phase === "ready" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-meta text-text-muted">
              {state.blob
                ? `${(state.blob.size / 1024 / 1024).toFixed(1)} MB`
                : ""}{" "}
              ·{" "}
              {state.downloaded
                ? "Descarga solicitada"
                : "Pendiente de descargar"}
            </p>
            {confirmDiscard ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-control">¿Descartar esta grabación?</span>
                <Button onClick={() => setConfirmDiscard(false)}>
                  Conservar
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    captureSession.clear();
                    setConfirmDiscard(false);
                  }}
                >
                  Descartar grabación
                </Button>
              </div>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmDiscard(true)}>
                Descartar y grabar otra
              </Button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
