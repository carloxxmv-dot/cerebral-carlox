import type { CSSProperties } from "react";


export interface DocFont { key: string; label: string; css: string }

export const DOC_FONTS: DocFont[] = [
{key:'sans',label:'Sistema',css:'-apple-system, BlinkMacSystemFont, Arial, sans-serif'},
{key:'display',label:'Geist',css:'var(--font-geist-sans), sans-serif'},
{key:'serif',label:'Georgia',css:'Georgia, serif'},
{key:'mono',label:'Geist Mono',css:'var(--font-geist-mono), monospace'}
];

export const DEFAULT_FONT = DOC_FONTS[0];

const norm = (s: string) => s.replace(/["']/g, "").replace(/\s+/g, "").toLowerCase();
export function fontFromCss(css: string | null | undefined): DocFont {
  if (!css) return DEFAULT_FONT;
  const n = norm(css);
  return DOC_FONTS.find((f) => norm(f.css) === n) ?? DOC_FONTS.find((f) => n.startsWith(norm(f.css).split(",")[0])) ?? {
    key: "custom", label: css.split(",")[0].replace(/["']/g, "").trim() || "Personalizada", css,
  };
}

export const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72];
export const MIN_SIZE = 6;
export const MAX_SIZE = 96;

export const LINE_HEIGHTS: { value: string; label: string }[] = [
  { value: "1", label: "Sencillo" },
  { value: "1.15", label: "1,15" },
  { value: "1.5", label: "1,5" },
  { value: "2", label: "Doble" },
];
export const DEFAULT_LINE_HEIGHT = "1.15";

export const NEUTRALS = ["#000000", "#262626", "#434343", "#666666", "#999999", "#B7B7B7", "#D9D9D9", "#EFEFEF", "#F7F7F7", "#FFFFFF"];
export const SIGNALS: { hex: string; label: string }[] = [
  { hex: "#FF6A1A", label: "Naranja" },
  { hex: "#2F6BFF", label: "Azul eléctrico" },
  { hex: "#FFE135", label: "Amarillo" },
  { hex: "#B8F23A", label: "Lima" },
  { hex: "#FF4433", label: "Rojo" },
  { hex: "#FF5FC8", label: "Rosa" },
  { hex: "#68E8FA", label: "Cian" },
];
export const DEEP = ["#B23C00", "#1440B8", "#8A6D00", "#3E7A00", "#B3170A", "#A3157C", "#00798C", "#5B2DB8"];
export const PASTELS = ["#FFE3D3", "#DCE6FF", "#FFF6B8", "#EEFCCB", "#FFE1DE", "#FFE0F4", "#DDFAFE", "#ECE3FF"];

export type BlockStyle = "normal" | "title" | "subtitle" | "h1" | "h2" | "h3" | "quote" | "code";
export const BLOCK_STYLES: { value: BlockStyle; label: string; size: number; preview: CSSProperties }[] = [
  { value: "normal", label: "Texto normal", size: 11, preview: { fontSize: 14 } },
  { value: "title", label: "Título", size: 26, preview: { fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" } },
  { value: "subtitle", label: "Subtítulo", size: 15, preview: { fontSize: 16, color: "var(--text-muted)" } },
  { value: "h1", label: "Encabezado 1", size: 20, preview: { fontSize: 19, fontWeight: 600 } },
  { value: "h2", label: "Encabezado 2", size: 16, preview: { fontSize: 16.5, fontWeight: 600 } },
  { value: "h3", label: "Encabezado 3", size: 14, preview: { fontSize: 15, fontWeight: 600, color: "var(--text-secondary)" } },
  { value: "quote", label: "Cita", size: 11, preview: { fontSize: 14, fontStyle: "italic", borderLeft: "2px solid var(--border-strong)", paddingLeft: 8 } },
  { value: "code", label: "Código", size: 10, preview: { fontSize: 13, fontFamily: "var(--font-term), monospace" } },
];

export const ZOOMS = [75, 90, 100, 110, 125, 150];
