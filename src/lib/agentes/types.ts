export type RoomState =
  | "trabajando"
  | "sin_encargo"
  | "espera"
  | "te_necesita"
  | "fallo"
  | "sin_senal";
export interface LayoutPiece {
  id: string;
  type: string;
  x: number;
  y: number;
  variant: number;
  agentId?: string | null;
}
export interface RoomLayout {
  schema: 3;
  width: number;
  depth: number;
  pieces: LayoutPiece[];
}
