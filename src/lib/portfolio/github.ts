import type { PortfolioData } from "./types";

const REPO = process.env.PORTFOLIO_GITHUB_REPO || "carloxxmv-dot/portfolio";
const BRANCH = process.env.PORTFOLIO_GITHUB_BRANCH || "main";
export const CONTENT_PATH = "src/data/content.json";
export const SITE_URL = (process.env.PORTFOLIO_SITE_URL || "https://portfolio.cmvconsole.es").replace(/\/$/, "");

export class PortfolioError extends Error {
  constructor(message: string, readonly status = 500) {
    super(message);
  }
}

function token(): string {
  const t = process.env.PORTFOLIO_GITHUB_TOKEN;
  if (!t) throw new PortfolioError("Falta configurar el acceso a GitHub (PORTFOLIO_GITHUB_TOKEN).", 503);
  return t;
}

async function gh<T>(path: string, init: RequestInit & { raw?: boolean } = {}): Promise<T> {
  const { raw, ...rest } = init;
  const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    ...rest,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token()}`,
      Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error(`GitHub ${res.status} ${path}: ${text.slice(0, 300)}`);
    if (res.status === 401 || res.status === 403)
      throw new PortfolioError("GitHub ha rechazado el acceso. Revisa el token del portfolio.", 502);
    if (res.status === 413 || res.status === 422)
      throw new PortfolioError("GitHub no ha aceptado el archivo (puede que sea demasiado grande).", 413);
    throw new PortfolioError(`GitHub respondió ${res.status}.`, 502);
  }
  return (raw ? await res.text() : await res.json()) as T;
}

async function headCommit(): Promise<string> {
  const ref = await gh<{ object: { sha: string } }>(`/git/ref/heads/${BRANCH}`);
  return ref.object.sha;
}

async function contentShaAt(commit: string): Promise<string> {
  const file = await gh<{ sha: string }>(
    `/contents/${CONTENT_PATH}?ref=${encodeURIComponent(commit)}`,
  );
  return file.sha;
}

export async function readPortfolio(): Promise<{
  content: PortfolioData;
  contentSha: string;
  siteUrl: string;
}> {
  const head = await headCommit();
  const [raw, contentSha] = await Promise.all([
    gh<string>(`/contents/${CONTENT_PATH}?ref=${head}`, { raw: true }),
    contentShaAt(head),
  ]);
  return { content: JSON.parse(raw) as PortfolioData, contentSha, siteUrl: SITE_URL };
}

export async function createGitBlob(base64: string): Promise<string> {
  const blob = await gh<{ sha: string }>(`/git/blobs`, {
    method: "POST",
    body: JSON.stringify({ content: base64, encoding: "base64" }),
  });
  return blob.sha;
}

const FILE_RE = /^public\/(images\/cms|media)\/[a-z0-9][a-z0-9._-]{0,120}$/;
export const isAllowedFilePath = (p: string) => FILE_RE.test(p) && !p.includes("..");
const SHA_RE = /^[0-9a-f]{40}$/;

export function validateContent(value: unknown): PortfolioData {
  const d = value as PortfolioData;
  if (
    !d ||
    typeof d !== "object" ||
    !d.personalInfo ||
    !d.lanyard ||
    !Array.isArray(d.projects) ||
    !Array.isArray(d.experience) ||
    !Array.isArray(d.education)
  )
    throw new PortfolioError("El contenido no tiene el formato del portfolio.", 400);
  const json = JSON.stringify(d);
  if (json.includes('"data:'))
    throw new PortfolioError("Hay una imagen sin subir. Vuelve a subirla.", 400);
  if (json.length > 1_500_000) throw new PortfolioError("El contenido es demasiado grande.", 413);
  return d;
}

export async function savePortfolio(input: {
  content: PortfolioData;
  contentSha: string;
  files: { path: string; sha: string }[];
  author: string;
}): Promise<{ commit: string; contentSha: string }> {
  for (const f of input.files) {
    if (!isAllowedFilePath(f.path) || !SHA_RE.test(f.sha))
      throw new PortfolioError("Archivo no válido.", 400);
  }
  const head = await headCommit();
  const currentSha = await contentShaAt(head);
  if (currentSha !== input.contentSha)
    throw new PortfolioError(
      "El portfolio ha cambiado desde que lo abriste. Recarga para ver la última versión.",
      409,
    );
  const base = await gh<{ tree: { sha: string } }>(`/git/commits/${head}`);
  const tree = await gh<{ sha: string }>(`/git/trees`, {
    method: "POST",
    body: JSON.stringify({
      base_tree: base.tree.sha,
      tree: [
        {
          path: CONTENT_PATH,
          mode: "100644",
          type: "blob",
          content: JSON.stringify(input.content, null, 2) + "\n",
        },
        ...input.files.map((f) => ({ path: f.path, mode: "100644", type: "blob", sha: f.sha })),
      ],
    }),
  });
  const commit = await gh<{ sha: string }>(`/git/commits`, {
    method: "POST",
    body: JSON.stringify({
      message: `Portfolio: cambios desde Cerebral Carlox (${input.author})`,
      tree: tree.sha,
      parents: [head],
    }),
  });
  await gh(`/git/refs/heads/${BRANCH}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });
  return { commit: commit.sha, contentSha: await contentShaAt(commit.sha) };
}

export async function publishState(commit: string): Promise<"pending" | "success" | "failure"> {
  if (!SHA_RE.test(commit)) throw new PortfolioError("Commit no válido.", 400);
  const s = await gh<{ state: string; total_count: number }>(`/commits/${commit}/status`);
  if (s.state === "success") return "success";
  if (s.state === "failure" || s.state === "error") return "failure";
  return "pending";
}
