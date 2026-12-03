"use client";

import { useRef, useState } from "react";
import { cx } from "@/components/bc";
import { withAlpha } from "./colors";
import type { BrushTool, Stroke } from "./types";
import { ColorStrip, DoneButton, GlyphUndo, SizeSlider, ToolGlyph } from "./ui";


const TOOLS: { id: BrushTool; label: string }[] = [
  { id: "pen", label: "Rotulador" },
  { id: "arrow", label: "Flecha" },
  { id: "marker", label: "Marcador" },
  { id: "neon", label: "Neón" },
  { id: "eraser", label: "Goma" },
];
const W_MIN = 6, W_MAX = 90;
const HOLD_MS = 550;

export interface DrawSettings { tool: BrushTool; color: string; width: number }

export function DrawMode({ strokes, onLive, onCommit, onDone, toStory, settings, onSettings, sampleColor }: {
  strokes: Stroke[];
  onLive: (s: Stroke[]) => void;
  onCommit: (s: Stroke[], before: Stroke[]) => void;
  onDone: () => void;
  toStory: (clientX: number, clientY: number) => { x: number; y: number };
  settings: DrawSettings;
  onSettings: (s: DrawSettings) => void;
  sampleColor: (clientX: number, clientY: number) => string | null;
}) {
  const [drawing, setDrawing] = useState(false);
  const [dropper, setDropper] = useState(false);
  const cur = useRef<{ before: Stroke[]; stroke: Stroke; hold: ReturnType<typeof setTimeout> | null; x0: number; y0: number; filled: boolean } | null>(null);
  const { tool, color, width } = settings;

  const down = (e: React.PointerEvent) => {
    if (dropper) { const c = sampleColor(e.clientX, e.clientY); if (c) onSettings({ ...settings, color: c }); setDropper(false); return; }
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {   }
    const p = toStory(e.clientX, e.clientY);
    const stroke: Stroke = { tool, color, width, points: [p.x, p.y] };
    const before = strokes;
    cur.current = { before, stroke, hold: null, x0: e.clientX, y0: e.clientY, filled: false };
    if (tool !== "eraser" && tool !== "arrow") {
      cur.current.hold = setTimeout(() => {
        const c = cur.current;
        if (!c) return;
        c.filled = true;
        onLive([...before, { tool: "fill", color: tool === "marker" ? withAlpha(color, 0.55) : color, width: 0, points: [] }]);
      }, HOLD_MS);
    }
    setDrawing(true);
    onLive([...before, stroke]);
  };
  const move = (e: React.PointerEvent) => {
    const c = cur.current;
    if (!c || c.filled) return;
    if (c.hold && Math.hypot(e.clientX - c.x0, e.clientY - c.y0) > 6) { clearTimeout(c.hold); c.hold = null; }
    const p = toStory(e.clientX, e.clientY);
    const pts = c.stroke.points;
    if (Math.hypot(p.x - pts[pts.length - 2], p.y - pts[pts.length - 1]) < 2.5) return;
    c.stroke = { ...c.stroke, points: [...pts, p.x, p.y] };
    onLive([...c.before, c.stroke]);
  };
  const up = () => {
    const c = cur.current;
    if (!c) return;
    if (c.hold) clearTimeout(c.hold);
    cur.current = null;
    setDrawing(false);
    const next = c.filled
      ? [...c.before, { tool: "fill" as const, color: tool === "marker" ? withAlpha(color, 0.55) : color, width: 0, points: [] }]
      : [...c.before, c.stroke];
    onCommit(next, c.before);
  };

  return (
    <div className="absolute inset-0 z-30">
      <div className={cx("absolute inset-0 touch-none", dropper ? "cursor-crosshair" : "cursor-crosshair")}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />

      <div className={cx("pointer-events-none absolute inset-0 transition-opacity duration-150", drawing && "opacity-0")}>
        <div className="pointer-events-auto absolute inset-x-0 top-0 flex items-center justify-between px-3 pt-3">
          <button type="button" aria-label="Deshacer" title="Deshacer" disabled={!strokes.length}
            onClick={() => onCommit(strokes.slice(0, -1), strokes)}
            className="grid h-11 w-11 place-items-center rounded-full text-white disabled:opacity-40">
            <GlyphUndo />
          </button>
          <div className="flex items-end gap-1.5">
            {TOOLS.map((t) => (
              <button key={t.id} type="button" title={t.label} aria-label={t.label} aria-pressed={tool === t.id}
                onClick={() => onSettings({ ...settings, tool: t.id })} className="grid h-12 w-9 place-items-end">
                <ToolGlyph tool={t.id} active={tool === t.id} color={color} />
              </button>
            ))}
          </div>
          <DoneButton onClick={onDone} />
        </div>

        <div className="pointer-events-auto absolute bottom-[30%] left-1.5 top-[16%]">
          <SizeSlider value={(width - W_MIN) / (W_MAX - W_MIN)} onChange={(v) => onSettings({ ...settings, width: Math.round(W_MIN + v * (W_MAX - W_MIN)) })} />
        </div>

        {tool !== "eraser" && (
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 pb-3">
            <p className="mb-1.5 text-center text-[12px] font-medium text-white/80 drop-shadow">Mantén pulsado en la historia para rellenar con el color</p>
            <ColorStrip value={color} onChange={(c) => onSettings({ ...settings, color: c })} onEyedropper={() => setDropper((v) => !v)} eyedropperActive={dropper} />
          </div>
        )}
      </div>
    </div>
  );
}
