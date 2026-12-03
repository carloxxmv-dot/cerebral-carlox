export const IG_COLORS: string[][] = [
  ["#FFFFFF", "#000000", "#3897F0", "#70C050", "#FDCB5C", "#FD8D32", "#ED4956", "#D10869", "#A307BA"],
  ["#ED0013", "#ED858E", "#FFD2D3", "#FFDBB4", "#FFC382", "#D28F47", "#996439", "#432324", "#1C4A2B"],
  ["#262626", "#363636", "#555555", "#737373", "#999999", "#B2B2B2", "#C7C7C7", "#DBDBDB", "#EFEFEF"],
];
export const ALL_COLORS = IG_COLORS.flat();

export const GRADIENTS: [string, string][] = [
  ["#F9A33B", "#D7305F"],
  ["#8A3AB9", "#E95950"],
  ["#4C68D7", "#C13584"],
  ["#2AC3D7", "#2E62E0"],
  ["#55D16F", "#1B9E8A"],
  ["#FDE36B", "#F57D3B"],
  ["#F2678E", "#8E44DF"],
  ["#262626", "#000000"],
  ["#4A4A4A", "#1F1F1F"],
  ["#F4D9C6", "#C99A85"],
  ["#A1C4FD", "#C2E9FB"],
  ["#FF9A9E", "#FAD0C4"],
];

export const IG_GRADIENT = ["#FEDA75", "#FA7E1E", "#D62976", "#962FBF", "#4F5BD5"];

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrastOn = (hex: string) => (luminance(hex) > 0.45 ? "#000000" : "#FFFFFF");

export function withAlpha(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a), y = hexToRgb(b);
  return rgbToHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}

export function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return rgbToHex(f(5) * 255, f(3) * 255, f(1) * 255);
}
