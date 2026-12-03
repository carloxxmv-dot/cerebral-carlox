export const DEFAULT_BRAND_COLOR = "#2f6bff";
export type Network =
  | "instagram"
  | "tiktok"
  | "youtube"
  | "linkedin"
  | "facebook"
  | "pinterest"
  | "x";
export const NETWORKS: Network[] = [
  "instagram",
  "tiktok",
  "youtube",
  "linkedin",
  "facebook",
  "pinterest",
  "x",
];
export interface Entity {
  id: string;
  isDemo: boolean;
}
export interface Brand extends Entity {
  name: string;
  color: string;
  handle: string;
  timezone: string;
}
export interface Post extends Entity {
  brandId: string;
  title: string;
  caption: string;
  network: Network;
  format: "post" | "reel" | "story" | "carousel" | "video" | "pin";
  status: "draft" | "planned" | "manualPublished";
  scheduledAt: string;
  mediaIds: string[];
  publishedUrl: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}
export interface Agent extends Entity {
  name: string;
  role: string;
  instructions: string;
  status: "Sin conectar" | "Demo";
  skills: string[];
}
export interface Skill extends Entity {
  name: string;
  description: string;
  instructions: string;
  category: string;
}
export interface HookTest extends Entity {
  brandId: string;
  title: string;
  a: string;
  b: string;
  impressionsA: number;
  retainedA: number;
  impressionsB: number;
  retainedB: number;
  notes: string;
}
export interface Metric extends Entity {
  brandId: string;
  date: string;
  network: Network;
  reach: number;
  impressions: number;
  likes: number;
  comments: number;
  saves: number;
  followers: number;
  source: "manual";
}
export interface Workspace {
  schema: 1;
  brands: Brand[];
  selectedBrandId: string;
  posts: Post[];
  agents: Agent[];
  skills: Skill[];
  hooks: HookTest[];
  metrics: Metric[];
  darkMode: boolean;
  displayName: string;
}
export const uid = () => crypto.randomUUID();
export const EMPTY_WORKSPACE: Workspace = {
  schema: 1,
  brands: [],
  selectedBrandId: "",
  posts: [],
  agents: [],
  skills: [],
  hooks: [],
  metrics: [],
  darkMode: false,
  displayName: "Carlos",
};
export const newWorkspace = (): Workspace => ({
  ...structuredClone(EMPTY_WORKSPACE),
  agents: [
    {
      id: "demo-editor",
      isDemo: true,
      name: "Editor de ejemplo",
      role: "Planificación de contenido",
      instructions:
        "Ejemplo ficticio. Sustituye estas instrucciones por tu flujo editorial.",
      status: "Demo",
      skills: ["Guion de vídeo"],
    },
  ],
  skills: [
    {
      id: "demo-video",
      isDemo: true,
      name: "Guion de vídeo",
      category: "Vídeo",
      description: "Ejemplo de estructura para un vídeo corto.",
      instructions:
        "DEMO FICTICIA\n1. Define la idea central.\n2. Redacta el hook.\n3. Desarrolla tres ideas.\n4. Revisa duración y subtítulos.",
    },
  ],
});
export function removeDemo(data: Workspace): Workspace {
  const posts = data.posts.filter((x) => !x.isDemo);
  const hooks = data.hooks.filter((x) => !x.isDemo);
  const metrics = data.metrics.filter((x) => !x.isDemo);
  const usedBrands = new Set(
    [...posts, ...hooks, ...metrics].map((x) => x.brandId),
  );
  const brands = data.brands
    .filter((x) => !x.isDemo || usedBrands.has(x.id))
    .map((x) => ({ ...x, isDemo: false }));
  return {
    ...data,
    brands,
    posts,
    hooks,
    metrics,
    selectedBrandId: brands.some((x) => x.id === data.selectedBrandId)
      ? data.selectedBrandId
      : "",
    agents: data.agents.filter((x) => !x.isDemo),
    skills: data.skills.filter((x) => !x.isDemo),
  };
}
export function safeHttpUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    return ["https:", "http:"].includes(u.protocol) &&
      !u.username &&
      !u.password
      ? u.href
      : null;
  } catch {
    return null;
  }
}
export function validatePost(p: Post): string | null {
  if (!p.brandId || !p.title.trim())
    return "Elige una marca y escribe un título.";
  if (!NETWORKS.includes(p.network)) return "Selecciona una red válida.";
  if (
    (p.status === "planned" && !p.scheduledAt) ||
    (p.scheduledAt !== "" && !validLocalDateTime(p.scheduledAt))
  )
    return "Elige una fecha y una hora válidas.";
  if (p.status === "manualPublished" && !safeHttpUrl(p.publishedUrl))
    return "Añade la URL pública para registrar una publicación manual.";
  return null;
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown) => typeof v === "string";
export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
export function validLocalDateTime(value: string): boolean {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    value,
  );
  return (
    !!match &&
    validDate(match[1]) &&
    Number(match[2]) < 24 &&
    Number(match[3]) < 60 &&
    (match[4] === undefined || Number(match[4]) < 60)
  );
}
export function validTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("es", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}
export function parseWorkspace(value: unknown): Workspace {
  if (!record(value) || value.schema !== 1)
    throw new Error("El archivo no es una copia de Cerebral Carlos v1.");
  const groups = [
    "brands",
    "posts",
    "agents",
    "skills",
    "hooks",
    "metrics",
  ] as const;
  const fields = {
    brands: ["name", "color", "handle", "timezone"],
    posts: [
      "brandId",
      "title",
      "caption",
      "network",
      "format",
      "status",
      "scheduledAt",
      "publishedUrl",
      "createdAt",
      "updatedAt",
    ],
    agents: ["name", "role", "instructions", "status"],
    skills: ["name", "description", "instructions", "category"],
    hooks: ["brandId", "title", "a", "b", "notes"],
    metrics: ["brandId", "date", "network", "source"],
  };
  for (const key of groups) {
    const rows = value[key];
    if (!Array.isArray(rows) || rows.length > 10000)
      throw new Error(`Colección inválida: ${key}.`);
    const ids = new Set();
    for (const row of rows) {
      if (
        !record(row) ||
        !text(row.id) ||
        !row.id ||
        typeof row.isDemo !== "boolean" ||
        ids.has(row.id)
      )
        throw new Error(`Registro inválido: ${key}.`);
      ids.add(row.id);
      if (fields[key].some((k) => !text(row[k])))
        throw new Error(`Campos inválidos: ${key}.`);
      if (
        key === "posts" &&
        (!Array.isArray(row.mediaIds) ||
          !row.mediaIds.every(text) ||
          !Array.isArray(row.tags) ||
          !row.tags.every(text) ||
          !["draft", "planned", "manualPublished"].includes(
            String(row.status),
          ) ||
          !["post", "reel", "story", "carousel", "video", "pin"].includes(
            String(row.format),
          ) ||
          validatePost(row as unknown as Post))
      )
        throw new Error("Publicación inválida.");
      if (
        key === "agents" &&
        (!Array.isArray(row.skills) ||
          !row.skills.every(text) ||
          !["Sin conectar", "Demo"].includes(String(row.status)))
      )
        throw new Error("Agente inválido.");
      if (
        key === "brands" &&
        (!/^#[0-9a-f]{6}$/i.test(String(row.color)) ||
          !String(row.name).trim() ||
          !validTimezone(String(row.timezone)))
      )
        throw new Error(
          "Marca inválida. Comprueba el nombre, color y zona horaria.",
        );
      if (key === "metrics" || key === "hooks") {
        const nums =
          key === "metrics"
            ? [
                "reach",
                "impressions",
                "likes",
                "comments",
                "saves",
                "followers",
              ]
            : ["impressionsA", "retainedA", "impressionsB", "retainedB"];
        if (
          nums.some(
            (k) =>
              typeof row[k] !== "number" ||
              !Number.isSafeInteger(row[k]) ||
              Number(row[k]) < 0,
          )
        )
          throw new Error(
            "Las métricas deben ser números enteros positivos o cero.",
          );
        if (
          key === "metrics" &&
          (!NETWORKS.includes(row.network as Network) ||
            row.source !== "manual" ||
            !validDate(String(row.date)))
        )
          throw new Error("Métrica inválida.");
        if (
          key === "hooks" &&
          (Number(row.retainedA) > Number(row.impressionsA) ||
            Number(row.retainedB) > Number(row.impressionsB))
        )
          throw new Error("La retención no puede superar las impresiones.");
      }
    }
  }
  if (
    !text(value.selectedBrandId) ||
    typeof value.darkMode !== "boolean" ||
    !text(value.displayName)
  )
    throw new Error("Preferencias inválidas.");
  const result = value as unknown as Workspace,
    ids = new Set(result.brands.map((b) => b.id));
  if (
    [...result.posts, ...result.metrics, ...result.hooks].some(
      (p) => !ids.has(p.brandId),
    )
  )
    throw new Error("Hay contenido sin su marca.");
  if (result.selectedBrandId && !ids.has(result.selectedBrandId))
    throw new Error("La marca seleccionada no existe.");
  return structuredClone(result);
}
export function retention(
  retained: number,
  impressions: number,
): number | null {
  return impressions > 0
    ? Math.round((retained / impressions) * 1000) / 10
    : null;
}
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function calendarDays(date: Date, mode: "month" | "week"): Date[] {
  const start = new Date(
    date.getFullYear(),
    date.getMonth(),
    mode === "month" ? 1 : date.getDate(),
  );
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return Array.from(
    { length: mode === "month" ? 42 : 7 },
    (_, i) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  );
}
