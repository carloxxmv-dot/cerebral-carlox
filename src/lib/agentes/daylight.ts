export type DayPhase =
  | "amanecer"
  | "manana"
  | "mediodia"
  | "tarde"
  | "anochecer"
  | "noche";
export interface Daylight {
  phase: DayPhase;
  sun: number | null;
  moon: number | null;
  times: { rise: number; noon: number; set: number };
}
export const DAYLIGHT: Daylight = {
  phase: "mediodia",
  sun: 0.5,
  moon: null,
  times: { rise: 0, noon: 0, set: 0 },
};
