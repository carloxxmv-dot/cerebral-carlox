export const W = 1080;
export const H = 1920;

export const TEXT_WRAP = 900;

export type TextAlign = "left" | "center" | "right";
export type TextBg = "none" | "solid" | "soft";
export type TextEffect = "none" | "glow" | "shadow" | "outline";

interface Base {
  id: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface TextEl extends Base {
  kind: "text";
  text: string;
  font: string;
  size: number;
  color: string;
  align: TextAlign;
  bg: TextBg;
  effect: TextEffect;
}

export type StickerType =
  | "mention" | "hashtag" | "location" | "link"
  | "time" | "day" | "date" | "temperature"
  | "poll" | "quiz" | "question" | "slider" | "countdown" | "addyours";

export interface StickerEl extends Base {
  kind: "sticker";
  type: StickerType;
  variant: number;
  data: StickerData;
}

export interface StickerData {
  text?: string;
  options?: string[];
  correct?: number;
  emoji?: string;
  value?: number;
  at?: string;
  when?: string;
  lang?: "es" | "en";
}

export interface EmojiEl extends Base {
  kind: "emoji";
  char: string;
}

export type PhotoShape = "rect" | "rounded" | "circle" | "heart" | "star" | "frame";

export interface PhotoEl extends Base {
  kind: "photo";
  asset: string;
  shape: PhotoShape;
  caption?: string;
}

export type StoryElement = TextEl | StickerEl | EmojiEl | PhotoEl;

export type BrushTool = "pen" | "arrow" | "marker" | "neon" | "eraser";

export interface Stroke {
  tool: BrushTool | "fill";
  color: string;
  width: number;
  points: number[];
}

export type Background =
  | { kind: "gradient"; index: number }
  | {
      kind: "media";
      media: "image" | "video";
      asset: string;
      natW: number;
      natH: number;
      x: number;
      y: number;
      scale: number;
      rotation: number;
      top: string;
      bottom: string;
      durationMs?: number;
      muted?: boolean;
    };

export interface StoryDoc {
  v: 1;
  bg: Background;
  strokes: Stroke[];
  elements: StoryElement[];
}

export function storyPixels(cssW: number, dpr: number): { w: number; h: number } {
  const w = Math.max(9, Math.round((cssW * dpr) / 9) * 9);
  return { w, h: (w / 9) * 16 };
}

export const newId = () => Math.random().toString(36).slice(2, 10);

export const emptyStory = (): StoryDoc => ({ v: 1, bg: { kind: "gradient", index: 0 }, strokes: [], elements: [] });
