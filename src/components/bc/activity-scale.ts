export type ActivityLevel = "alta" | "media" | "baja";

export function activityWash(score: number | null | undefined): string | undefined {
  if (!score || !Number.isFinite(score) || score <= 0.05) return undefined;
  return `color-mix(in srgb, var(--sig-lime) ${Math.round(Math.min(1, score) * 13)}%, transparent)`;
}

export function activityLevel(score: number | null | undefined): ActivityLevel | null {
  if (!score || !Number.isFinite(score) || score <= 0.05) return null;
  return score >= 0.67 ? "alta" : score >= 0.34 ? "media" : "baja";
}
