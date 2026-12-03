export type DeskPhase = "hablar" | "llamar" | "teclear";

export const ACCENT_LOOP_SEC = 18;
export const ACCENT_PINK = "#FF7EB6";
export const ACCENT_PINK_D = "#C94F86";
export const ACCENT_PINK_L = "#FFC2DC";

const STEPS: [number, DeskPhase][] = [[5, "hablar"], [10, "llamar"], [13, "hablar"], [ACCENT_LOOP_SEC, "teclear"]];

export function deskPhase(t: number): DeskPhase {
  const k = ((t % ACCENT_LOOP_SEC) + ACCENT_LOOP_SEC) % ACCENT_LOOP_SEC;
  for (const [end, phase] of STEPS) if (k < end) return phase;
  return "teclear";
}
