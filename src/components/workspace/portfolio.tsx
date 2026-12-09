"use client";
/* eslint-disable @next/next/no-img-element -- vistas previas locales (blob:) y de otro dominio */

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { upload } from "@vercel/blob/client";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ExternalLink,
  ImagePlus,
  Plus,
  RotateCcw,
  Save,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  Button,
  Callout,
  Card,
  Field,
  IconButton,
  Input,
  PageHeader,
  PillTabs,
  Textarea,
  askConfirm,
  cx,
} from "@/components/bc";
import type {
  Chapter,
  Education,
  Experience,
  GalleryImage,
  PortfolioData,
  Project,
  Social,
  VideoStory,
} from "@/lib/portfolio/types";
import { MAX_VIDEO_BYTES } from "@/lib/portfolio/limits";


interface Media {
  src: (url: string) => string;
  addImage: (file: File) => Promise<string>;
  addVideo: (file: File, onProgress: (pct: number) => void) => Promise<string>;
}
const MediaCtx = createContext<Media | null>(null);
const useMedia = () => {
  const m = useContext(MediaCtx);
  if (!m) throw new Error("MediaCtx");
  return m;
};

function compressImage(file: File, max = 1600): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo leer la imagen"))), "image/jpeg", 0.82);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error("No se pudo leer la imagen"));
    img.src = URL.createObjectURL(file);
  });
}

async function blobToBase64(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function hashOf(b: Blob): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", await b.arrayBuffer());
  return Array.from(new Uint8Array(d).slice(0, 8), (x) => x.toString(16).padStart(2, "0")).join("");
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\.[a-z0-9]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "video";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}


type FieldType = "text" | "textarea" | "lines" | "tags" | "image" | "socials" | "chapters";
interface FieldDef { key: string; label: string; type: FieldType; hint?: string }

const PROJECT_FIELDS: FieldDef[] = [
  { key: "title", label: "Título", type: "text" },
  { key: "subtitle", label: "Subtítulo", type: "text" },
  { key: "category", label: "Categoría", type: "text" },
  { key: "year", label: "Año", type: "text" },
  { key: "client", label: "Cliente", type: "text" },
  { key: "role", label: "Rol", type: "text" },
  { key: "summary", label: "Resumen", type: "textarea" },
  { key: "description", label: "Descripción", type: "textarea" },
  { key: "responsibilities", label: "Responsabilidades", type: "lines", hint: "Una por línea" },
  { key: "challenge", label: "Desafío", type: "textarea" },
  { key: "solution", label: "Solución", type: "textarea" },
  { key: "highlightResult", label: "Resultado destacado", type: "textarea" },
  { key: "stack", label: "Etiquetas", type: "tags", hint: "Separadas por comas" },
  { key: "liveUrl", label: "Enlace (opcional)", type: "text" },
  { key: "id", label: "Identificador", type: "text", hint: "Sin espacios ni tildes" },
];
const EXPERIENCE_FIELDS: FieldDef[] = [
  { key: "role", label: "Puesto", type: "text" },
  { key: "company", label: "Empresa", type: "text" },
  { key: "period", label: "Periodo", type: "text" },
  { key: "startYear", label: "Año de inicio", type: "text" },
  { key: "location", label: "Ubicación", type: "text" },
  { key: "description", label: "Descripción", type: "textarea" },
  { key: "achievements", label: "Logros", type: "lines", hint: "Uno por línea" },
];
const EDUCATION_FIELDS: FieldDef[] = [
  { key: "degree", label: "Título", type: "text" },
  { key: "institution", label: "Centro", type: "text" },
  { key: "period", label: "Periodo", type: "text" },
  { key: "location", label: "Ubicación", type: "text" },
  { key: "description", label: "Descripción", type: "textarea" },
  { key: "highlights", label: "Hitos", type: "lines", hint: "Uno por línea" },
];
const VIDEO_FIELDS: FieldDef[] = [
  { key: "title", label: "Título", type: "text" },
  { key: "project", label: "Etiqueta", type: "text", hint: "Va encima del título" },
  { key: "summary", label: "Breve descripción", type: "textarea", hint: "Se ve en la pantalla principal" },
  { key: "idea", label: "La idea", type: "textarea", hint: "Se ve al pulsar «Ver»" },
  { key: "link", label: "Enlace al original (opcional)", type: "text", hint: "Instagram, YouTube…" },
  { key: "chapters", label: "Capítulos", type: "chapters", hint: "Se reproducen en este orden" },
];
const LANYARD_FIELDS: FieldDef[] = [
  { key: "photo", label: "Foto", type: "image" },
  { key: "name", label: "Nombre en la tarjeta", type: "text" },
  { key: "role", label: "Rol", type: "text" },
  { key: "birthDate", label: "Nacimiento / edad", type: "text" },
  { key: "location", label: "Ubicación", type: "text" },
  { key: "languages", label: "Idiomas", type: "text" },
  { key: "phone", label: "Teléfono (también el de WhatsApp)", type: "text" },
  { key: "mobility", label: "Movilidad", type: "text" },
];
const GENERAL_FIELDS: FieldDef[] = [
  { key: "shortName", label: "Nombre de portada", type: "text", hint: "La última letra alterna entre X y S" },
  { key: "headline", label: "Línea bajo el nombre", type: "text", hint: "Separa con |" },
  { key: "name", label: "Nombre completo", type: "text" },
  { key: "initials", label: "Iniciales", type: "text" },
  { key: "projectsTitle", label: "Título de Proyectos", type: "text" },
  { key: "projectsSubtitle", label: "Subtítulo de Proyectos", type: "text" },
  { key: "contactTitle", label: "Título de Contacto", type: "textarea", hint: "Intro = salto de línea · *palabra* = en color" },
  { key: "email", label: "Email", type: "text" },
  { key: "location", label: "Ubicación (pie de página)", type: "text" },
  { key: "socials", label: "Redes sociales", type: "socials" },
];

type Tab = "projects" | "experience" | "videos" | "education" | "general" | "lanyard";
const TABS: { value: Tab; label: string }[] = [
  { value: "projects", label: "Proyectos" },
  { value: "experience", label: "Trayectoria" },
  { value: "videos", label: "Vídeos" },
  { value: "education", label: "Formación" },
  { value: "general", label: "Portada y contacto" },
  { value: "lanyard", label: "Lanyard" },
];
type ListKey = "projects" | "experience" | "education" | "videos";
const LIST_OF: Partial<Record<Tab, ListKey>> = { projects: "projects", experience: "experience", education: "education", videos: "videos" };
const FIELDS_OF: Record<Tab, FieldDef[]> = {
  projects: PROJECT_FIELDS,
  experience: EXPERIENCE_FIELDS,
  education: EDUCATION_FIELDS,
  videos: VIDEO_FIELDS,
  general: GENERAL_FIELDS,
  lanyard: LANYARD_FIELDS,
};

const uid = (p: string) => `${p}-${Date.now().toString(36)}`;
const blankOf: Record<ListKey, () => unknown> = {
  projects: (): Project => ({
    id: uid("proyecto"), title: "Nuevo proyecto", subtitle: "", category: "", year: String(new Date().getFullYear()), client: "", role: "",
    summary: "", description: "", responsibilities: [], challenge: "", solution: "", highlightResult: "", stack: [], featuredImage: "", galleryImages: [],
  }),
  experience: (): Experience => ({
    id: uid("exp"), role: "Nuevo puesto", company: "", period: "", startYear: "", location: "", type: "", description: "", achievements: [], technologies: [],
  }),
  videos: (): VideoStory => ({ id: uid("video"), title: "Nueva pieza", project: "", summary: "", idea: "", link: "", chapters: [] }),
  education: (): Education => ({
    id: uid("edu"), degree: "Nueva formación", institution: "", period: "", location: "", grade: "", description: "", highlights: [], certifications: [],
  }),
};
const labelOf = (item: Record<string, unknown>) =>
  String(item.title ?? (item.role && item.company ? `${item.company} · ${item.role}` : item.degree ?? item.role ?? "—"));


type Status =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "publishing"; commit: string }
  | { kind: "live" }
  | { kind: "error"; message: string };

export default function PortfolioPage() {
  const [draft, setDraft] = useState<PortfolioData | null>(null);
  const [contentSha, setContentSha] = useState("");
  const [siteUrl, setSiteUrl] = useState("https://portfolio.cmvconsole.es");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("projects");
  const [selected, setSelected] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const pending = useRef(new Map<string, { sha: string; preview: string }>());
  const [, bump] = useState(0);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch("/api/portfolio", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
      setDraft(data.content);
      setContentSha(data.contentSha);
      setSiteUrl(data.siteUrl);
      setDirty(false);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);
  useEffect(() => void load(), [load]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (status.kind !== "publishing") return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      try {
        const res = await fetch(`/api/portfolio/status?commit=${status.commit}`, { cache: "no-store" });
        const { state } = await res.json();
        if (state === "success") return setStatus({ kind: "live" });
        if (state === "failure") return setStatus({ kind: "error", message: "Vercel no pudo publicar la web. Los cambios están guardados; avísame y lo miro." });
      } catch {
      }
      setTimeout(tick, 8000);
    };
    const t = setTimeout(tick, 8000);
    return () => { stop = true; clearTimeout(t); };
  }, [status]);

  const media = useMemo<Media>(() => ({
    src: (url) => {
      if (!url) return "";
      if (/^(https?:|blob:|data:)/.test(url)) return url;
      const p = pending.current.get(url.replace(/^\.?\//, ""));
      return p ? p.preview : `${siteUrl}/${url.replace(/^\.?\//, "")}`;
    },
    addImage: async (file) => {
      const blob = await compressImage(file);
      const name = `images/cms/${await hashOf(blob)}.jpg`;
      if (!pending.current.has(name)) {
        const { sha } = await postJson<{ sha: string }>("/api/portfolio/file", { path: "public/" + name, data: await blobToBase64(blob) });
        pending.current.set(name, { sha, preview: URL.createObjectURL(blob) });
        bump((n) => n + 1);
      }
      return name;
    },
    addVideo: async (file, onProgress) => {
      if (file.size > MAX_VIDEO_BYTES) throw new Error(`Pesa ${Math.round(file.size / 1048576)} MB y el máximo es 70 MB. Comprímelo un poco antes.`);
      const ext = file.name.toLowerCase().endsWith(".webm") ? "webm" : "mp4";
      const name = `media/${slug(file.name)}-${Date.now().toString(36)}.${ext}`;
      const blob = await upload(`portfolio-inbox/${name.slice(6)}`, file, {
        access: "public",
        handleUploadUrl: "/api/portfolio/blob",
        multipart: file.size > 8 * 1048576,
        onUploadProgress: (p) => onProgress(Math.round(p.percentage * 0.9)),
      });
      const { sha } = await postJson<{ sha: string }>("/api/portfolio/file", { path: "public/" + name, blobUrl: blob.url });
      onProgress(100);
      pending.current.set(name, { sha, preview: URL.createObjectURL(file) });
      bump((n) => n + 1);
      return name;
    },
  }), [siteUrl]);

  if (loadError)
    return (
      <>
        <PageHeader display title="Portfolio" />
        <Callout signal="var(--sig-red)" title="No se pudo abrir el portfolio">{loadError}</Callout>
        <Button className="mt-4" leading={<RotateCcw size={16} />} onClick={() => void load()}>Reintentar</Button>
      </>
    );
  if (!draft)
    return (
      <>
        <PageHeader display title="Portfolio" />
        <p className="text-control text-text-light">Cargando el contenido de la web…</p>
      </>
    );

  const change = (next: PortfolioData) => {
    setDraft(next);
    setDirty(true);
    if (status.kind === "live" || status.kind === "error") setStatus({ kind: "idle" });
  };

  const save = async () => {
    setStatus({ kind: "saving" });
    try {
      const json = JSON.stringify(draft);
      const files = [...pending.current.entries()]
        .filter(([path]) => json.includes(`"${path}"`))
        .map(([path, f]) => ({ path: "public/" + path, sha: f.sha }));
      const res = await postJson<{ commit: string; contentSha: string }>("/api/portfolio", { content: draft, contentSha, files });
      setContentSha(res.contentSha);
      setDirty(false);
      setStatus({ kind: "publishing", commit: res.commit });
    } catch (e) {
      setStatus({ kind: "error", message: (e as Error).message });
    }
  };

  const listKey = LIST_OF[tab];
  const list: Record<string, unknown>[] = listKey ? ((draft[listKey] ?? []) as unknown as Record<string, unknown>[]) : [];
  const objectKey = tab === "general" ? "personalInfo" : "lanyard";
  const current: Record<string, unknown> | undefined = listKey ? list[selected] : (draft[objectKey] as unknown as Record<string, unknown>);

  const setList = (next: Record<string, unknown>[]) => listKey && change({ ...draft, [listKey]: next } as PortfolioData);
  const patchCurrent = (patch: Record<string, unknown>) => {
    if (listKey) {
      const next = [...list];
      next[selected] = { ...next[selected], ...patch };
      setList(next);
    } else {
      change({ ...draft, [objectKey]: { ...draft[objectKey], ...patch } } as PortfolioData);
    }
  };
  const addItem = () => {
    if (!listKey) return;
    setList([...list, blankOf[listKey]() as Record<string, unknown>]);
    setSelected(list.length);
  };
  const removeItem = async (i: number) => {
    const ok = await askConfirm({ title: `¿Borrar «${labelOf(list[i])}»?`, message: "Desaparecerá de la web al guardar.", confirmLabel: "Borrar", danger: true });
    if (!ok) return;
    setList(list.filter((_, k) => k !== i));
    setSelected(Math.max(0, i - 1));
  };
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    setList(next);
    setSelected(j);
  };

  const busy = status.kind === "saving";
  return (
    <MediaCtx.Provider value={media}>
      <PageHeader
        display
        title="Portfolio"
        description="Edita tu web pública. Al guardar se publica sola en 1-2 minutos."
        actions={
          <>
            <a href={siteUrl} target="_blank" rel="noreferrer">
              <Button leading={<ExternalLink size={16} />}>Ver la web</Button>
            </a>
            <Button
              disabled={!dirty || busy}
              leading={<RotateCcw size={16} />}
              onClick={async () => {
                if (await askConfirm({ title: "¿Descartar los cambios sin guardar?", confirmLabel: "Descartar", danger: true })) void load();
              }}
            >
              Descartar
            </Button>
            <Button variant="primary" leading={<Save size={16} />} loading={busy} disabled={!dirty || busy} onClick={() => void save()}>
              Guardar y publicar
            </Button>
          </>
        }
      />

      <StatusBar status={status} dirty={dirty} siteUrl={siteUrl} />

      <PillTabs
        className="mb-5"
        tabs={TABS}
        value={tab}
        onChange={(t) => { setTab(t); setSelected(0); }}
      />

      <div className={cx("grid gap-5", listKey && "lg:grid-cols-[minmax(300px,340px)_minmax(0,1fr)]")}>
        {listKey && (
          <Card padded={false} className="h-fit p-2">
            <ul className="grid gap-0.5">
              {list.map((item, i) => (
                <li
                  key={String(item.id) + i}
                  className={cx("group flex items-center gap-0.5 rounded-control pr-1", selected === i ? "bg-bg-tertiary" : "hover:bg-surface-hover")}
                >
                  <button
                    onClick={() => setSelected(i)}
                    className={cx("min-w-0 flex-1 truncate px-3 py-2 text-left text-control", item.hidden ? "text-text-light line-through" : "text-text-main")}
                  >
                    {labelOf(item)}
                  </button>
                  <IconButton size="sm" label={item.hidden ? "Mostrar en la web" : "Ocultar en la web"} onClick={() => { const n = [...list]; n[i] = { ...n[i], hidden: !n[i].hidden }; setList(n); }}>
                    {item.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                  </IconButton>
                  <IconButton size="sm" label="Subir" onClick={() => move(i, -1)}><ArrowUp size={14} /></IconButton>
                  <IconButton size="sm" label="Bajar" onClick={() => move(i, 1)}><ArrowDown size={14} /></IconButton>
                  <IconButton size="sm" label="Borrar" onClick={() => void removeItem(i)}><Trash2 size={14} /></IconButton>
                </li>
              ))}
            </ul>
            <Button size="sm" className="mt-2 w-full" leading={<Plus size={14} />} onClick={addItem}>Añadir</Button>
          </Card>
        )}

        <Card>
          {current ? (
            <div className="grid max-w-3xl gap-5">
              {tab === "projects" && (
                <ProjectImages key={"img" + selected} project={current as unknown as Project} onChange={patchCurrent} />
              )}
              {current.hidden === true && (
                <Callout title="Oculto en la web">Se guarda aquí para cuando quieras volver a mostrarlo.</Callout>
              )}
              {FIELDS_OF[tab].map((f) => (
                <FieldEditor key={tab + selected + f.key} def={f} value={current[f.key]} onChange={(v) => patchCurrent({ [f.key]: v })} />
              ))}
            </div>
          ) : (
            <p className="text-control text-text-light">No hay elementos. Pulsa «Añadir».</p>
          )}
        </Card>
      </div>
    </MediaCtx.Provider>
  );
}

function StatusBar({ status, dirty, siteUrl }: { status: Status; dirty: boolean; siteUrl: string }) {
  let node: ReactNode = null;
  if (status.kind === "saving") node = <Callout title="Guardando…">Subiendo los cambios a la web.</Callout>;
  else if (status.kind === "publishing")
    node = <Callout signal="var(--sig-blue)" title="Publicando…">Guardado. La web se está actualizando; tarda 1-2 minutos.</Callout>;
  else if (status.kind === "live")
    node = (
      <Callout signal="var(--sig-lime)" title="Publicado">
        Los cambios ya están en <a className="underline" href={siteUrl} target="_blank" rel="noreferrer">{siteUrl.replace(/^https?:\/\//, "")}</a>.
      </Callout>
    );
  else if (status.kind === "error") node = <Callout signal="var(--sig-red)" title="No se pudo guardar">{status.message}</Callout>;
  else if (dirty) node = <Callout title="Cambios sin guardar">Pulsa «Guardar y publicar» para subirlos a la web.</Callout>;
  return node ? <div className="mb-5">{node}</div> : null;
}


function FieldEditor({ def, value, onChange }: { def: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  const id = useId();
  switch (def.type) {
    case "text":
      return <Field label={def.label} hint={def.hint} htmlFor={id}><Input id={id} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} /></Field>;
    case "textarea":
      return <Field label={def.label} hint={def.hint} htmlFor={id}><Textarea id={id} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} /></Field>;
    case "lines":
      return (
        <Field label={def.label} hint={def.hint} htmlFor={id}>
          <Textarea
            id={id}
            className="min-h-[120px]"
            value={((value as string[]) ?? []).join("\n")}
            onChange={(e) => onChange(e.target.value.split("\n"))}
            onBlur={(e) => onChange(e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))}
          />
        </Field>
      );
    case "tags":
      return <TagsField def={def} value={(value as string[]) ?? []} onChange={onChange} />;
    case "image":
      return <ImageField def={def} value={String(value ?? "")} onChange={onChange} />;
    case "socials":
      return <SocialsField def={def} value={(value as Social[]) ?? []} onChange={onChange} />;
    case "chapters":
      return <ChaptersField def={def} value={(value as Chapter[]) ?? []} onChange={onChange} />;
  }
}

function TagsField({ def, value, onChange }: { def: FieldDef; value: string[]; onChange: (v: unknown) => void }) {
  const [text, setText] = useState(value.join(", "));
  const id = useId();
  return (
    <Field label={def.label} hint={def.hint} htmlFor={id}>
      <Input id={id} value={text} onChange={(e) => { setText(e.target.value); onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean)); }} />
    </Field>
  );
}

function useUpload() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

function ImageField({ def, value, onChange }: { def: FieldDef; value: string; onChange: (v: unknown) => void }) {
  const media = useMedia();
  const ref = useRef<HTMLInputElement>(null);
  const up = useUpload();
  return (
    <Field label={def.label} error={up.error || undefined}>
      <div className="flex items-center gap-4">
        <div className="h-28 w-24 shrink-0 overflow-hidden rounded-control bg-surface-inset">
          {value && <img src={media.src(value)} alt="" className="h-full w-full object-cover" />}
        </div>
        <Button size="sm" leading={<ImagePlus size={14} />} loading={up.busy} onClick={() => ref.current?.click()}>Cambiar foto</Button>
        <input
          ref={ref}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void up.run(async () => onChange(await media.addImage(f)));
          }}
        />
      </div>
    </Field>
  );
}

function SocialsField({ def, value, onChange }: { def: FieldDef; value: Social[]; onChange: (v: unknown) => void }) {
  const set = (i: number, patch: Partial<Social>) => onChange(value.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  return (
    <Field label={def.label}>
      <div className="grid gap-2">
        {value.map((x, i) => (
          <div key={i} className="flex gap-2">
            <Input className="!w-36 shrink-0" value={x.name} placeholder="Nombre" onChange={(e) => set(i, { name: e.target.value })} />
            <Input value={x.url} placeholder="https://…" onChange={(e) => set(i, { url: e.target.value })} />
            <IconButton label="Quitar" onClick={() => onChange(value.filter((_, k) => k !== i))}><X size={16} /></IconButton>
          </div>
        ))}
        <Button size="sm" className="justify-self-start" leading={<Plus size={14} />} onClick={() => onChange([...value, { name: "", url: "" }])}>Añadir red</Button>
      </div>
    </Field>
  );
}

function ChaptersField({ def, value, onChange }: { def: FieldDef; value: Chapter[]; onChange: (v: unknown) => void }) {
  const media = useMedia();
  const posterRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const target = useRef(-1);
  const [busy, setBusy] = useState<{ i: number; pct: number } | null>(null);
  const [error, setError] = useState("");
  const latest = useRef(value);
  latest.current = value;
  const set = (i: number, patch: Partial<Chapter>) => onChange(latest.current.map((c, k) => (k === i ? { ...c, ...patch } : c)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <Field label={def.label} hint={def.hint} error={error || undefined}>
      <div className="grid gap-2">
        {value.map((c, i) => (
          <div key={i} className={cx("flex min-w-0 items-start gap-2 rounded-control border border-border-dark p-2 sm:gap-3", c.hidden && "opacity-50")}>
            <button
              onClick={() => { target.current = i; posterRef.current?.click(); }}
              title="Cambiar portada"
              className="relative aspect-[9/16] w-11 shrink-0 sm:w-14 overflow-hidden rounded-[6px] bg-surface-inset"
            >
              {c.poster && <img src={media.src(c.poster)} alt="" className="h-full w-full object-cover" />}
              {c.video && <span className="absolute inset-x-0 bottom-0 bg-black/70 text-center text-[9px] text-white">vídeo</span>}
            </button>
            <div className="grid min-w-0 flex-1 gap-1.5">
              <div className="flex gap-1.5">
                <Input className="min-w-0" value={c.title} placeholder="Título del capítulo" onChange={(e) => set(i, { title: e.target.value })} />
                <Input className="!w-16 shrink-0 sm:!w-20" value={c.duration ?? ""} placeholder="1:30" onChange={(e) => set(i, { duration: e.target.value })} />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="min-w-0 flex-1 truncate text-meta text-text-light">
                  {busy?.i === i ? `Subiendo vídeo… ${busy.pct}%` : c.video ? c.video.split("/").pop() : "Sin vídeo (solo portada)"}
                </span>
                <Button
                  size="sm"
                  leading={<Upload size={14} />}
                  disabled={!!busy}
                  onClick={() => { target.current = i; videoRef.current?.click(); }}
                >
                  {c.video ? "Cambiar vídeo" : "Subir vídeo"}
                </Button>
              </div>
            </div>
            <div className="flex flex-col">
              <IconButton size="sm" label={c.hidden ? "Mostrar capítulo" : "Ocultar capítulo"} onClick={() => set(i, { hidden: !c.hidden })}>
                {c.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
              </IconButton>
              <IconButton size="sm" label="Subir" onClick={() => move(i, -1)}><ArrowUp size={14} /></IconButton>
              <IconButton size="sm" label="Bajar" onClick={() => move(i, 1)}><ArrowDown size={14} /></IconButton>
              <IconButton size="sm" label="Quitar" onClick={() => onChange(value.filter((_, k) => k !== i))}><X size={14} /></IconButton>
            </div>
          </div>
        ))}
        <Button size="sm" className="justify-self-start" leading={<Plus size={14} />} onClick={() => onChange([...value, { title: `Capítulo ${value.length + 1}`, poster: "" }])}>
          Añadir capítulo
        </Button>
        <p className="text-meta text-text-light">Pulsa la miniatura para cambiar la portada. Vídeos verticales en MP4, hasta 70 MB (mejor menos de 20 MB para que carguen rápido).</p>
      </div>
      <input
        ref={posterRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          const i = target.current;
          if (!f || i < 0) return;
          setError("");
          try {
            set(i, { poster: await media.addImage(f) });
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      />
      <input
        ref={videoRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          const i = target.current;
          if (!f || i < 0) return;
          setError("");
          setBusy({ i, pct: 0 });
          try {
            const path = await media.addVideo(f, (pct) => setBusy({ i, pct }));
            set(i, { video: path });
          } catch (err) {
            setError(`No se pudo subir el vídeo: ${(err as Error).message}`);
          } finally {
            setBusy(null);
          }
        }}
      />
    </Field>
  );
}

function ProjectImages({ project, onChange }: { project: Project; onChange: (patch: Record<string, unknown>) => void }) {
  const media = useMedia();
  const ref = useRef<HTMLInputElement>(null);
  const up = useUpload();
  const gallery = project.galleryImages ?? [];
  const all: GalleryImage[] =
    project.featuredImage && !gallery.some((g) => g.url === project.featuredImage)
      ? [{ url: project.featuredImage, caption: "", position: project.featuredPosition, zoom: project.featuredZoom }, ...gallery]
      : gallery;
  const [editing, setEditing] = useState(() => Math.max(0, all.findIndex((g) => g.url === project.featuredImage)));
  const cur = all[editing];

  const commit = (next: GalleryImage[], extra: Record<string, unknown> = {}) => {
    const featured = (extra.featuredImage as string | undefined) ?? project.featuredImage;
    const f = next.find((g) => g.url === featured);
    onChange({ galleryImages: next, featuredPosition: f?.position, featuredZoom: f?.zoom, ...extra });
  };
  const setAt = (i: number, patch: Partial<GalleryImage>) => commit(all.map((g, k) => (k === i ? { ...g, ...patch } : g)));
  const remove = async (i: number) => {
    if (!(await askConfirm({ title: "¿Quitar esta imagen del proyecto?", confirmLabel: "Quitar", danger: true }))) return;
    const removed = all[i];
    const next = all.filter((_, k) => k !== i);
    commit(next, removed.url === project.featuredImage ? { featuredImage: next[0]?.url ?? "" } : {});
    setEditing(Math.max(0, Math.min(editing, next.length - 1)));
  };
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= all.length) return;
    const next = [...all];
    [next[i], next[j]] = [next[j], next[i]];
    commit(next);
    setEditing(j);
  };
  const add = (files: File[]) =>
    up.run(async () => {
      const urls: string[] = [];
      for (const f of files) urls.push(await media.addImage(f));
      commit([...all, ...urls.map((url) => ({ url, caption: "" }))], project.featuredImage ? {} : { featuredImage: urls[0] });
      setEditing(all.length);
    });

  return (
    <section className="rounded-card bg-surface-inset p-4">
      <div className="mb-3 flex items-baseline justify-between text-meta font-medium text-text-muted">
        Imágenes del proyecto
        <span className="font-normal text-text-light">Pulsa una para encuadrarla</span>
      </div>
      {all.length === 0 ? (
        <p className="text-control text-text-light">Este proyecto no tiene fotos: sale con una portada de texto.</p>
      ) : (
        <div className="grid gap-5 md:grid-cols-[220px_1fr]">
          {cur && (
            <FrameEditor
              key={cur.url}
              url={media.src(cur.url)}
              position={cur.position || "50% 50%"}
              zoom={cur.zoom || 1}
              onChange={(position, zoom) => setAt(editing, { position, zoom })}
            />
          )}
          <div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {all.map((g, i) => {
                const isFeatured = g.url === project.featuredImage;
                return (
                  <div key={g.url + i} className={cx("group relative overflow-hidden rounded-control ring-2", i === editing ? "ring-text-main" : "ring-transparent")}>
                    <button onClick={() => setEditing(i)} className="block aspect-[3/4] w-full overflow-hidden bg-surface-panel">
                      <img src={media.src(g.url)} alt="" className="h-full w-full object-cover" style={{ objectPosition: g.position || "50% 50%" }} />
                    </button>
                    {isFeatured && <span className="absolute left-1 top-1 rounded-full bg-black/75 px-1.5 py-0.5 text-[9px] font-semibold text-white">★ Destacada</span>}
                    <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/70 px-1 py-0.5 text-xs text-white md:opacity-0 md:transition md:group-hover:opacity-100">
                      <button onClick={() => move(i, -1)} title="Mover antes" className="px-1">←</button>
                      {!isFeatured && <button onClick={() => commit(all, { featuredImage: g.url })} title="Hacer destacada" className="px-1">★</button>}
                      <button onClick={() => move(i, 1)} title="Mover después" className="px-1">→</button>
                      <button onClick={() => void remove(i)} title="Quitar" className="px-1">✕</button>
                    </div>
                  </div>
                );
              })}
            </div>
            {cur && (
              <div className="mt-4 grid gap-2">
                <Input value={cur.caption} placeholder="Pie de foto de la imagen seleccionada" onChange={(e) => setAt(editing, { caption: e.target.value })} />
                {cur.url !== project.featuredImage && (
                  <Button size="sm" className="justify-self-start" leading={<Star size={14} />} onClick={() => commit(all, { featuredImage: cur.url })}>
                    Usar como destacada
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {up.error && <p className="mt-3 text-meta text-accent-red">{up.error}</p>}
      <Button size="sm" variant="primary" className="mt-4" leading={<ImagePlus size={14} />} loading={up.busy} onClick={() => ref.current?.click()}>
        Subir imágenes
      </Button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) void add(files);
        }}
      />
    </section>
  );
}

function FrameEditor({ url, position, zoom, onChange }: { url: string; position: string; zoom: number; onChange: (position: string, zoom: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(position);
  const [z, setZ] = useState(zoom);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const parse = (p: string) => p.split(" ").map((v) => parseFloat(v) || 50) as [number, number];
  const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
  return (
    <div>
      <div
        ref={box}
        className="relative aspect-[3/4] w-full cursor-grab touch-none overflow-hidden rounded-card bg-surface-panel active:cursor-grabbing"
        onPointerDown={(e) => {
          const [px, py] = parse(pos);
          drag.current = { x: e.clientX, y: e.clientY, px, py };
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const r = box.current?.getBoundingClientRect();
          if (!d || !r) return;
          setPos(`${clamp(d.px - ((e.clientX - d.x) / r.width) * 100 / z)}% ${clamp(d.py - ((e.clientY - d.y) / r.height) * 100 / z)}%`);
        }}
        onPointerUp={() => {
          if (drag.current) onChange(pos, z);
          drag.current = null;
        }}
      >
        <div className="h-full w-full" style={{ transform: `scale(${z})`, transformOrigin: pos }}>
          <img src={url} alt="" draggable={false} className="pointer-events-none h-full w-full object-cover" style={{ objectPosition: pos }} />
        </div>
        <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-white/80">Arrastra para encuadrar</span>
      </div>
      <label className="mt-3 flex items-center gap-3 text-meta text-text-muted">
        Zoom
        <input
          type="range"
          min={1}
          max={2.5}
          step={0.05}
          value={z}
          onChange={(e) => setZ(parseFloat(e.target.value))}
          onPointerUp={() => onChange(pos, z)}
          onKeyUp={() => onChange(pos, z)}
          className="flex-1"
        />
      </label>
      <button onClick={() => { setPos("50% 50%"); setZ(1); onChange("50% 50%", 1); }} className="mt-2 text-meta text-text-light hover:text-text-main">
        Restablecer encuadre
      </button>
    </div>
  );
}
