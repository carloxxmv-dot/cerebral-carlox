import localFont from "next/font/local";
import type { TextEffect } from "./types";

const classic = localFont({ src: [{ path: "../../app/fonts/stories/instrument-sans-500.woff2", weight: "500" }, { path: "../../app/fonts/stories/instrument-sans-700.woff2", weight: "700" }], display: "swap", preload: false });
const modern = localFont({ src: "../../app/fonts/stories/gabarito-600.woff2", weight: "600", display: "swap", preload: false });
const neon = localFont({ src: "../../app/fonts/stories/yellowtail-400.woff2", weight: "400", display: "swap", preload: false });
const typewriter = localFont({ src: [{ path: "../../app/fonts/stories/courier-prime-400.woff2", weight: "400" }, { path: "../../app/fonts/stories/courier-prime-700.woff2", weight: "700" }], display: "swap", preload: false });
const strong = localFont({ src: "../../app/fonts/stories/archivo-900-italic.woff2", weight: "900", style: "italic", display: "swap", preload: false });
const elegant = localFont({ src: "../../app/fonts/stories/bodoni-moda-500-italic.woff2", weight: "500", style: "italic", display: "swap", preload: false });
const directional = localFont({ src: "../../app/fonts/stories/lexend-700.woff2", weight: "700", display: "swap", preload: false });
const literature = localFont({ src: "../../app/fonts/stories/literata-500.woff2", weight: "500", display: "swap", preload: false });
const meme = localFont({ src: "../../app/fonts/stories/comic-neue-700.woff2", weight: "700", display: "swap", preload: false });
const signature = localFont({ src: "../../app/fonts/stories/marck-script-400.woff2", weight: "400", display: "swap", preload: false });
const editor = localFont({ src: "../../app/fonts/stories/fraunces-600.woff2", weight: "600", display: "swap", preload: false });
const bubble = localFont({ src: "../../app/fonts/stories/coiny-400.woff2", weight: "400", display: "swap", preload: false });
const deco = localFont({ src: "../../app/fonts/stories/limelight-400.woff2", weight: "400", display: "swap", preload: false });
const poster = localFont({ src: "../../app/fonts/stories/gravitas-one-400.woff2", weight: "400", display: "swap", preload: false });
const squeeze = localFont({ src: "../../app/fonts/stories/anton-400.woff2", weight: "400", display: "swap", preload: false });
const journal = localFont({ src: "../../app/fonts/stories/caveat-600.woff2", weight: "600", display: "swap", preload: false });

export interface StoryFont {
  id: string;
  label: string;
  family: string;
  weight: number;
  italic?: boolean;
  upper?: boolean;
  tracking?: number;
  lh: number;
  k: number;
  effect?: TextEffect;
}

const fam = (f: { style: { fontFamily: string } }) => f.style.fontFamily;

export const STORY_FONTS: StoryFont[] = [
  { id: "classic", label: "Clásico", family: fam(classic), weight: 500, lh: 1.2, k: 1 },
  { id: "modern", label: "Moderno", family: fam(modern), weight: 600, upper: true, tracking: 0.06, lh: 1.18, k: 0.82 },
  { id: "neon", label: "Neón", family: fam(neon), weight: 400, lh: 1.15, k: 1.2, effect: "glow" },
  { id: "typewriter", label: "Máquina de escribir", family: fam(typewriter), weight: 400, lh: 1.25, k: 0.98 },
  { id: "strong", label: "Fuerte", family: fam(strong), weight: 900, italic: true, upper: true, lh: 1.08, k: 0.92 },
  { id: "elegant", label: "Elegante", family: fam(elegant), weight: 500, italic: true, lh: 1.12, k: 1.08 },
  { id: "directional", label: "Direccional", family: fam(directional), weight: 700, lh: 1.15, k: 0.9 },
  { id: "literature", label: "Literatura", family: fam(literature), weight: 500, lh: 1.22, k: 1 },
  { id: "meme", label: "Meme", family: fam(meme), weight: 700, lh: 1.15, k: 1.05 },
  { id: "signature", label: "Firma", family: fam(signature), weight: 400, lh: 1.15, k: 1.25 },
  { id: "editor", label: "Editor", family: fam(editor), weight: 600, tracking: 0.04, lh: 1.15, k: 0.95 },
  { id: "bubble", label: "Burbuja", family: fam(bubble), weight: 400, lh: 1.15, k: 0.9 },
  { id: "deco", label: "Deco", family: fam(deco), weight: 400, tracking: 0.03, lh: 1.15, k: 1 },
  { id: "poster", label: "Póster", family: fam(poster), weight: 400, lh: 1.12, k: 0.78 },
  { id: "squeeze", label: "Estrecha", family: fam(squeeze), weight: 400, upper: true, lh: 1.05, k: 1.1 },
  { id: "journal", label: "Diario", family: fam(journal), weight: 600, lh: 1.1, k: 1.3 },
];

export const fontById = (id: string) => STORY_FONTS.find((f) => f.id === id) ?? STORY_FONTS[0];

export const cssFont = (f: StoryFont, px: number) => `${f.italic ? "italic " : ""}${f.weight} ${px}px ${f.family}`;

export const STICKER_FAMILY = `${fam(classic)}, -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif`;
export const STICKER_BOLD = `${fam(directional)}, -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif`;
export const EMOJI_FAMILY = `"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;

export async function loadStoryFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const tests = STORY_FONTS.map((f) => cssFont(f, 40));
  tests.push(`700 40px ${fam(classic)}`, `700 40px ${fam(typewriter)}`);
  await Promise.all(tests.map((t) => document.fonts.load(t, "AaBb@#ÁÑ0").catch(() => undefined)));
}
