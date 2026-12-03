"use client";

import { useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/bc";
import { ALL_COLORS, hsvToHex } from "./colors";


type GP = { size?: number; className?: string };
const G = ({ size = 26, className, children, fill }: GP & { children: ReactNode; fill?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke={fill ? "none" : "currentColor"} strokeWidth={1.9}
    strokeLinecap="round" strokeLinejoin="round" className={cx("drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]", className)} aria-hidden>{children}</svg>
);

export const GlyphX = (p: GP) => <G {...p}><path d="M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5" /></G>;
export const GlyphBack = (p: GP) => <G {...p}><path d="M15 5 8 12l7 7" /></G>;
export const GlyphSticker = (p: GP) => <G {...p}><path d="M20 12.5V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h5.5Z" /><path d="M20 12.5 12.5 20M20 12.5h-4.5a3 3 0 0 0-3 3V20" /><path d="M8.6 9.4h.01M14.4 9.4h.01" /><path d="M8.5 13.6c.9 1 2 1.5 3.4 1.4" /></G>;
export const GlyphDraw = (p: GP) => <G {...p}><path d="M3.5 17.5c2.5-6 5-9.5 6.5-9 2 .7-3 8.5-.8 9.3 2 .7 4.6-7.6 6.9-6.8 1.6.6-.6 4.4.7 4.9.9.3 2-.9 3.7-2.9" /></G>;
export const GlyphDownload = (p: GP) => <G {...p}><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15" /></G>;
export const GlyphChevronDown = (p: GP) => <G {...p}><path d="m6 9.5 6 6 6-6" /></G>;
export const GlyphUndo = (p: GP) => <G {...p}><path d="M9 6 4.5 10.5 9 15" /><path d="M4.5 10.5H14a5.5 5.5 0 0 1 0 11h-2.5" /></G>;
export const GlyphTrash = (p: GP) => <G {...p}><path d="M4.5 7h15M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7M6.5 7l.8 11.3c.1 1 .9 1.7 1.9 1.7h5.6c1 0 1.8-.7 1.9-1.7L17.5 7" /></G>;
export const GlyphSoundOn = (p: GP) => <G {...p}><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></G>;
export const GlyphSoundOff = (p: GP) => <G {...p}><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" /><path d="m15.5 9.5 5 5M20.5 9.5l-5 5" /></G>;
export const GlyphSend = (p: GP) => <G {...p}><path d="M5 12h13M12.5 6l6 6-6 6" /></G>;
export const GlyphPhoto = (p: GP) => <G {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="3.5" /><circle cx="9" cy="9.5" r="1.7" /><path d="m4 17.5 4.5-4.5 3.5 3.5 2.5-2.5 5.5 5.5" /></G>;
export const GlyphSearch = (p: GP) => <G {...p}><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></G>;
export const GlyphEyedropper = (p: GP) => <G {...p}><path d="m13.5 6.5 4 4M15.6 4.4a2.1 2.1 0 0 1 3 3l-1.9 1.9-3-3ZM13.8 6.2 5.3 14.7l-.8 4.8 4.8-.8 8.5-8.5" /></G>;
export const GlyphCheck = (p: GP) => <G {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></G>;
export const GlyphPlus = (p: GP) => <G {...p}><path d="M12 5v14M5 12h14" /></G>;

export const AlignGlyph = ({ align, size = 26 }: { align: "left" | "center" | "right"; size?: number }) => (
  <G size={size}>
    {align === "left" && <path d="M4.5 6.5h15M4.5 10.5h9M4.5 14.5h15M4.5 18.5h9" />}
    {align === "center" && <path d="M4.5 6.5h15M7.5 10.5h9M4.5 14.5h15M7.5 18.5h9" />}
    {align === "right" && <path d="M4.5 6.5h15M10.5 10.5h9M4.5 14.5h15M10.5 18.5h9" />}
  </G>
);

export function BgGlyph({ mode }: { mode: "none" | "solid" | "soft" }) {
  return (
    <span className={cx("grid h-[26px] w-[26px] place-items-center rounded-[6px] border-[1.8px] border-white text-[15px] font-bold leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]",
      mode === "solid" ? "bg-white text-black" : mode === "soft" ? "bg-white/45 text-white" : "text-white")}>A</span>
  );
}

export function ToolGlyph({ tool, active, color }: { tool: "pen" | "arrow" | "marker" | "neon" | "eraser"; active: boolean; color: string }) {
  const tip = tool === "eraser" ? "#FFFFFF" : color;
  return (
    <svg width="30" height="38" viewBox="0 0 30 38" aria-hidden className={cx("drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] transition-transform", active && "-translate-y-1.5")}>
      {tool === "arrow" ? (
        <g stroke="#FFF" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M15 34V6M8 13l7-7 7 7" /></g>
      ) : tool === "eraser" ? (
        <g><rect x="8" y="6" width="14" height="28" rx="3" fill="#FFF" /><rect x="8" y="6" width="14" height="9" rx="3" fill="#F2A7C3" /></g>
      ) : (
        <g>
          <path d={tool === "marker" ? "M9 34V15l2-7h8l2 7v19Z" : "M10 34V15l5-10 5 10v19Z"} fill="#FFF" />
          <path d={tool === "marker" ? "M11 8h8l2 7H9Z" : "M15 5l5 10H10Z"} fill={tip} style={tool === "neon" ? { filter: `drop-shadow(0 0 3px ${tip})` } : undefined} />
        </g>
      )}
    </svg>
  );
}

export function DoneButton({ onClick, children = "Listo" }: { onClick: () => void; children?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="rounded-full px-2 py-1 text-[17px] font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] active:opacity-60">
      {children}
    </button>
  );
}

export function RoundIcon({ onClick, label, children, active, className }: { onClick?: () => void; label: string; children: ReactNode; active?: boolean; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label}
      className={cx("grid h-11 w-11 place-items-center rounded-full text-white transition-transform active:scale-90", active && "bg-white/20", className)}>
      {children}
    </button>
  );
}

export function ColorStrip({ value, onChange, onEyedropper, eyedropperActive }: {
  value: string; onChange: (c: string) => void; onEyedropper?: () => void; eyedropperActive?: boolean;
}) {
  const [custom, setCustom] = useState(false);
  const isCustom = !ALL_COLORS.includes(value.toUpperCase());
  return (
    <div className="relative">
      {custom && <HuePicker value={value} onChange={onChange} onClose={() => setCustom(false)} />}
      <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto px-3 py-1.5">
        {onEyedropper && (
          <button type="button" onClick={onEyedropper} aria-label="Cuentagotas" title="Cuentagotas: toca la historia para coger un color"
            className={cx("grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full border-2 border-white text-white", eyedropperActive ? "bg-white text-black" : "bg-black/20")}>
            <GlyphEyedropper size={16} />
          </button>
        )}
        {ALL_COLORS.map((c) => (
          <button key={c} type="button" onClick={() => onChange(c)} aria-label={c} title={c}
            className={cx("h-[30px] w-[30px] shrink-0 rounded-full border-2 border-white shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-transform",
              value.toUpperCase() === c ? "scale-[1.18]" : "active:scale-90")}
            style={{ background: c }} />
        ))}
        <button type="button" onClick={() => setCustom((v) => !v)} aria-label="Color personalizado" title="Color personalizado"
          className={cx("h-[30px] w-[30px] shrink-0 rounded-full border-2 border-white shadow-[0_1px_3px_rgba(0,0,0,0.35)]", isCustom && "scale-[1.18]")}
          style={{ background: isCustom ? value : "conic-gradient(#ED4956,#FDCB5C,#70C050,#3897F0,#A307BA,#ED4956)" }} />
      </div>
    </div>
  );
}

function HuePicker({ value, onChange, onClose }: { value: string; onChange: (c: string) => void; onClose: () => void }) {
  const [h, setH] = useState(330);
  const pad = useRef<HTMLDivElement>(null);
  const hue = useRef<HTMLDivElement>(null);
  const pick = (e: React.PointerEvent, el: HTMLDivElement | null, f: (x: number, y: number) => void) => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    f(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)));
  };
  const onPad = (x: number, y: number) => onChange(hsvToHex(h, x, 1 - y));
  return (
    <div className="absolute bottom-full left-3 right-3 mb-2 rounded-2xl bg-[#1f1f1f]/95 p-3 shadow-xl backdrop-blur" onPointerDown={(e) => e.stopPropagation()}>
      <div ref={pad} className="h-28 w-full cursor-crosshair touch-none rounded-xl"
        style={{ background: `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${h} 100% 50%))` }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e, pad.current, onPad); }}
        onPointerMove={(e) => e.buttons && pick(e, pad.current, onPad)} />
      <div ref={hue} className="mt-3 h-4 w-full cursor-pointer touch-none rounded-full"
        style={{ background: "linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)" }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e, hue.current, (x) => { setH(x * 360); onChange(hsvToHex(x * 360, 1, 1)); }); }}
        onPointerMove={(e) => e.buttons && pick(e, hue.current, (x) => { setH(x * 360); onChange(hsvToHex(x * 360, 1, 1)); })} />
      <div className="mt-3 flex items-center justify-between">
        <span className="h-6 w-6 rounded-full border-2 border-white" style={{ background: value }} />
        <button type="button" onClick={onClose} className="text-[14px] font-semibold text-white">Listo</button>
      </div>
    </div>
  );
}

export function SizeSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const set = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    onChange(Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)));
  };
  return (
    <div ref={ref} role="slider" aria-label="Tamaño" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} tabIndex={0}
      onKeyDown={(e) => { if (e.key === "ArrowUp") onChange(Math.min(1, value + 0.04)); if (e.key === "ArrowDown") onChange(Math.max(0, value - 0.04)); }}
      onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); set(e); }}
      onPointerMove={(e) => e.buttons && set(e)}
      className="relative h-full w-9 cursor-pointer touch-none">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 36 100" preserveAspectRatio="none" aria-hidden>
        <path d="M11 2 L25 2 L19.5 98 L16.5 98 Z" fill="rgba(255,255,255,0.4)" stroke="rgba(255,255,255,0.85)" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="absolute left-1/2 h-[22px] w-[22px] -translate-x-1/2 translate-y-1/2 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.4)]"
        style={{ bottom: `${value * 100}%` }} />
    </div>
  );
}
