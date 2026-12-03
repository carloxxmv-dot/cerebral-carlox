import type { LayoutPiece, RoomLayout } from "./types";
export type Zone =
  | "trabajo"
  | "salon"
  | "simulador"
  | "domino"
  | "cocina"
  | "estudio"
  | "gimnasio"
  | "deco";

export interface Spot {
  dx: number;
  dy: number;
  pose: "sit" | "stand" | "bench";
  facing: 0 | 1 | 2 | 3;
}

export interface CatalogItem {
  type: string;
  label: string;
  zone: Zone;
  variants: [number, number][];
  solid: boolean;
  seat?: Spot[];
  leisure?: Spot[][];
  max?: number;
  wall?: "x" | "y";
}

export const BENCH_SPOT = { dx: 2, dy: 1 } as const;

export const CATALOG: CatalogItem[] = [
  {
    type: "desk",
    label: "Puesto con Studio Display y MacBook",
    zone: "trabajo",
    variants: [[2, 1]],
    solid: true,
    seat: [{ dx: 0, dy: 1, pose: "sit", facing: 3 }],
    max: 8,
  },
  {
    type: "sofa",
    label: "Sofá de terciopelo con chaise longue",
    zone: "salon",
    variants: [[4, 2]],
    solid: true,
    leisure: [
      [
        { dx: 0, dy: 0, pose: "sit", facing: 3 },
        { dx: 1, dy: 1, pose: "sit", facing: 3 },
        { dx: 2, dy: 1, pose: "sit", facing: 3 },
        { dx: 3, dy: 1, pose: "sit", facing: 3 },
      ],
    ],
    max: 2,
  },
  {
    type: "puff",
    label: "Puf",
    zone: "salon",
    variants: [[1, 1]],
    solid: true,
    leisure: [[{ dx: 0, dy: 0, pose: "sit", facing: 0 }]],
    max: 3,
  },
  {
    type: "tv",
    label: "Mueble con tele en la pared y PlayStation",
    zone: "salon",
    variants: [[4, 1]],
    solid: true,
    max: 1,
    wall: "y",
  },
  {
    type: "coffee-table",
    label: "Mesa baja",
    zone: "salon",
    variants: [[2, 1]],
    solid: true,
    max: 3,
  },
  {
    type: "rug",
    label: "Alfombra verde «WET GRASS»",
    zone: "salon",
    variants: [[4, 2]],
    solid: false,
    max: 2,
  },
  {
    type: "f1-cockpit",
    label: "Cockpit de simulación con asiento baquet",
    zone: "simulador",
    variants: [[1, 2]],
    solid: true,
    leisure: [[{ dx: 0, dy: 1, pose: "sit", facing: 3 }]],
    max: 1,
  },
  {
    type: "domino-table",
    label: "Mesa de dominó con puros y ceniceros",
    zone: "domino",
    variants: [[2, 2]],
    solid: true,
    leisure: [
      [
        { dx: -1, dy: 0, pose: "sit", facing: 0 },
        { dx: 2, dy: 1, pose: "sit", facing: 2 },
        { dx: 1, dy: -1, pose: "sit", facing: 1 },
        { dx: 0, dy: 2, pose: "sit", facing: 3 },
      ],
    ],
    max: 1,
  },
  {
    type: "kitchen-counter",
    label: "Cocina con cafetera",
    zone: "cocina",
    variants: [[1, 4]],
    solid: true,
    leisure: [
      [
        { dx: 1, dy: 1, pose: "stand", facing: 0 },
        { dx: 1, dy: 3, pose: "stand", facing: 2 },
      ],
    ],
    max: 1,
    wall: "x",
  },
  {
    type: "kitchen-island",
    label: "Isla de cocina con taburetes",
    zone: "cocina",
    variants: [[1, 3]],
    solid: true,
    leisure: [[{ dx: 1, dy: 1, pose: "stand", facing: 2 }]],
    max: 1,
  },
  {
    type: "studio-desk",
    label: "Mesa de estudio con monitor y Yamaha HS7",
    zone: "estudio",
    variants: [[1, 3]],
    solid: true,
    leisure: [[{ dx: 1, dy: 1, pose: "sit", facing: 2 }]],
    max: 1,
    wall: "x",
  },
  {
    type: "keyboard-stand",
    label: "Teclado MIDI en soporte, en L con la mesa",
    zone: "estudio",
    variants: [[2, 1]],
    solid: true,
    leisure: [[{ dx: 0, dy: 1, pose: "sit", facing: 3 }]],
    max: 1,
  },
  {
    type: "speaker",
    label: "Monitor Yamaha HS7",
    zone: "estudio",
    variants: [[1, 1]],
    solid: true,
    max: 4,
  },
  {
    type: "mic-stand",
    label: "Micrófono con pie",
    zone: "estudio",
    variants: [[1, 1]],
    solid: true,
    leisure: [[{ dx: 1, dy: 0, pose: "stand", facing: 2 }]],
    max: 1,
  },
  {
    type: "bench-press",
    label: "Press de banca con soporte, barra olímpica y esterilla",
    zone: "gimnasio",
    variants: [[3, 3]],
    solid: true,
    leisure: [[{ ...BENCH_SPOT, pose: "bench", facing: 0 }]],
    max: 1,
  },
  {
    type: "motorbike",
    label: "Moto deportiva negra y verde",
    zone: "deco",
    variants: [[2, 1]],
    solid: true,
    max: 1,
  },
  {
    type: "plant",
    label: "Planta (variante 1: palmera de interior)",
    zone: "deco",
    variants: [
      [1, 1],
      [1, 1],
    ],
    solid: true,
    max: 10,
  },
  {
    type: "dog",
    label: "Pastor alemán durmiendo",
    zone: "deco",
    variants: [[2, 1]],
    solid: true,
    max: 2,
  },
  {
    type: "floor-lamp",
    label: "Lámpara de pie",
    zone: "deco",
    variants: [[1, 1]],
    solid: true,
    max: 6,
  },
];

export const REQUIRED_ZONES: Exclude<Zone, "deco">[] = [
  "trabajo",
  "salon",
  "simulador",
  "domino",
  "cocina",
  "estudio",
];

export function catalogItem(type: string): CatalogItem | null {
  return CATALOG.find((c) => c.type === type) ?? null;
}

export function footprint(p: LayoutPiece): [number, number] {
  const c = catalogItem(p.type);
  if (!c) return [1, 1];
  return c.variants[p.variant] ?? c.variants[0];
}

export const EMPTY_ROOM: RoomLayout = {
  schema: 3,
  width: 16,
  depth: 12,
  pieces: [
    { id: "plant1", type: "plant", x: 0, y: 0, variant: 0 },
    { id: "kitchen", type: "kitchen-counter", x: 0, y: 1, variant: 0 },
    { id: "tv", type: "tv", x: 5, y: 0, variant: 0 },
    { id: "rug", type: "rug", x: 5, y: 3, variant: 0 },
    { id: "sofa", type: "sofa", x: 5, y: 5, variant: 0 },
    { id: "desk1", type: "desk", x: 10, y: 2, variant: 0 },
    { id: "desk2", type: "desk", x: 13, y: 2, variant: 0 },
    { id: "desk3", type: "desk", x: 10, y: 6, variant: 0 },
    { id: "desk4", type: "desk", x: 13, y: 6, variant: 0 },
    { id: "plant2", type: "plant", x: 15, y: 0, variant: 1 },
    { id: "plant3", type: "plant", x: 0, y: 10, variant: 1 },
    { id: "lamp", type: "floor-lamp", x: 9, y: 0, variant: 0 },
    { id: "table", type: "coffee-table", x: 6, y: 3, variant: 0 },
  ],
};
