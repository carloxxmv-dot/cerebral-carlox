"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cx } from "@/components/bc";
import { contrastOn } from "./colors";
import { cssFont, fontById, STORY_FONTS } from "./fonts";
import { measurer } from "./paint";
import { drawText, layoutText } from "./render";
import { H, TEXT_WRAP, W, type TextEffect, type TextEl, storyPixels } from "./types";
import { AlignGlyph, BgGlyph, ColorStrip, DoneButton, SizeSlider } from "./ui";


export const TEXT_MIN = 36, TEXT_MAX = 230;
const EDIT_Y = H * 0.4;

type Strip = "fonts" | "colors" | "effects";
const EFFECTS: { id: TextEffect; label: string }[] = [
  { id: "none", label: "Sin efecto" },
  { id: "glow", label: "Neón" },
  { id: "shadow", label: "Sombra" },
  { id: "outline", label: "Contorno" },
];

function editX(boxW: number, align: TextEl["align"]) {
  if (align === "left") return W / 2 - TEXT_WRAP / 2 + boxW / 2;
  if (align === "right") return W / 2 + TEXT_WRAP / 2 - boxW / 2;
  return W / 2;
}

export function TextEditor({ draft, onChange, onDone, stageW, sampleColor }: {
  draft: TextEl;
  onChange: (d: TextEl) => void;
  onDone: () => void;
  stageW: number;
  sampleColor: (clientX: number, clientY: number) => string | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const [strip, setStrip] = useState<Strip>("fonts");
  const [dropper, setDropper] = useState(false);
  const k = stageW / W;
  const f = fontById(draft.font);
  const L = layoutText(measurer(), draft);
  const x = editX(L.boxW, draft.align);

  useLayoutEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const { w: cw, h: ch } = storyPixels(stageW, dpr);
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const ctx = c.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.setTransform(cw / W, 0, 0, cw / W, 0, 0);
    ctx.translate(x, EDIT_Y);
    if (draft.text) drawText(ctx, draft, L);
  });

  useEffect(() => {
    const a = area.current;
    if (!a) return;
    a.focus({ preventScroll: true });
    a.setSelectionRange(a.value.length, a.value.length);
  }, []);

  const [, setTick] = useState(0);
  useEffect(() => { document.fonts?.ready.then(() => setTick((t) => t + 1)); }, [draft.font]);

  const set = (p: Partial<TextEl>) => onChange({ ...draft, ...p });
  const ink = draft.bg === "solid" ? contrastOn(draft.color) : draft.color;
  const sizeV = (draft.size - TEXT_MIN) / (TEXT_MAX - TEXT_MIN);

  const cycleAlign = () => set({ align: draft.align === "center" ? "left" : draft.align === "left" ? "right" : "center" });
  const cycleBg = () => set({ bg: draft.bg === "none" ? "solid" : draft.bg === "solid" ? "soft" : "none" });

  return (
    <div className="absolute inset-0 z-30" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onDone(); } }}>
      <div className={cx("absolute inset-0 bg-black/55", dropper && "cursor-crosshair")}
        onPointerDown={(e) => {
          if (dropper) { e.currentTarget.setPointerCapture(e.pointerId); const c = sampleColor(e.clientX, e.clientY); if (c) set({ color: c }); return; }
          onDone();
        }}
        onPointerMove={(e) => { if (dropper && e.buttons) { const c = sampleColor(e.clientX, e.clientY); if (c) set({ color: c }); } }}
        onPointerUp={() => dropper && setDropper(false)} />
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" />
      <textarea
        ref={area}
        value={draft.text}
        onChange={(e) => set({ text: e.target.value })}
        spellCheck={false}
        aria-label="Texto de la historia"
        className="absolute resize-none overflow-hidden border-0 bg-transparent p-0 outline-none"
        style={{
          left: (W / 2 - TEXT_WRAP / 2) * k,
          top: (EDIT_Y - L.boxH / 2) * k,
          width: TEXT_WRAP * k,
          height: (L.boxH + L.lineH) * k,
          font: cssFont(f, L.px * k),
          lineHeight: `${L.lineH * k}px`,
          letterSpacing: `${(f.tracking ?? 0) * L.px * k}px`,
          textTransform: f.upper ? "uppercase" : "none",
          textAlign: draft.align,
          color: "transparent",
          caretColor: ink === "#000000" && draft.bg === "none" ? "#000" : "#3897F0",
          whiteSpace: "pre-wrap",
          overflowWrap: "break-word",
        }}
      />

      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-3 pt-3">
        <span className="w-14" />
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Colores" title="Colores" onClick={() => setStrip((s) => (s === "colors" ? "fonts" : "colors"))}
            className={cx("grid h-11 w-11 place-items-center rounded-full", strip === "colors" && "bg-white/20")}>
            <span className="h-[26px] w-[26px] rounded-full border-2 border-white shadow-[0_1px_3px_rgba(0,0,0,0.4)]"
              style={{ background: "conic-gradient(#ED4956,#FDCB5C,#70C050,#3897F0,#A307BA,#ED4956)" }} />
          </button>
          <button type="button" aria-label="Alineación" title="Alineación" onClick={cycleAlign} className="grid h-11 w-11 place-items-center rounded-full text-white">
            <AlignGlyph align={draft.align} />
          </button>
          <button type="button" aria-label="Fondo del texto" title="Fondo del texto" onClick={cycleBg} className="grid h-11 w-11 place-items-center rounded-full">
            <BgGlyph mode={draft.bg} />
          </button>
          <button type="button" aria-label="Efectos" title="Efectos" onClick={() => setStrip((s) => (s === "effects" ? "fonts" : "effects"))}
            className={cx("grid h-11 w-11 place-items-center rounded-full text-white", strip === "effects" && "bg-white/20")}>
            <span className="relative text-[18px] font-bold leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">A<span className="absolute -right-2 -top-1.5 text-[11px]">✦</span></span>
          </button>
        </div>
        <span className="flex w-14 justify-end"><DoneButton onClick={onDone} /></span>
      </div>

      <div className="absolute bottom-[34%] left-1.5 top-[14%]">
        <SizeSlider value={sizeV} onChange={(v) => set({ size: Math.round(TEXT_MIN + v * (TEXT_MAX - TEXT_MIN)) })} />
      </div>

      <div className="absolute inset-x-0 bottom-0 pb-3">
        {strip === "fonts" && (
          <>
            <p className="mb-2 text-center text-[13px] font-semibold text-white/90 drop-shadow">{f.label}</p>
            <div className="no-scrollbar flex gap-2.5 overflow-x-auto px-3 py-1">
              {STORY_FONTS.map((sf) => (
                <button key={sf.id} type="button" title={sf.label} aria-label={sf.label}
                  onClick={() => set({ font: sf.id, effect: sf.effect ?? (fontById(draft.font).effect === draft.effect ? "none" : draft.effect) })}
                  className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-full border-[1.5px] text-[17px] leading-none transition-colors",
                    draft.font === sf.id ? "border-white bg-white text-black" : "border-white/80 bg-black/25 text-white")}
                  style={{ font: cssFont(sf, sf.id === "signature" || sf.id === "journal" || sf.id === "neon" ? 21 : 17), textTransform: "none" }}>
                  Aa
                </button>
              ))}
            </div>
          </>
        )}
        {strip === "colors" && (
          <ColorStrip value={draft.color} onChange={(c) => set({ color: c })} onEyedropper={() => setDropper((v) => !v)} eyedropperActive={dropper} />
        )}
        {strip === "effects" && (
          <div className="no-scrollbar flex justify-center gap-3 overflow-x-auto px-3 py-1">
            {EFFECTS.map((ef) => (
              <button key={ef.id} type="button" onClick={() => set({ effect: ef.id })} title={ef.label}
                className={cx("flex h-11 shrink-0 items-center rounded-full border-[1.5px] px-4 text-[14px] font-semibold",
                  draft.effect === ef.id ? "border-white bg-white text-black" : "border-white/80 bg-black/25 text-white")}
                style={ef.id === "glow" && draft.effect !== ef.id ? { textShadow: "0 0 8px #ff4fd8, 0 0 2px #fff" } : ef.id === "outline" && draft.effect !== ef.id ? { WebkitTextStroke: "0.6px #000" } : undefined}>
                {ef.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
