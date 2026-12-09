import { NextResponse, type NextRequest } from "next/server";
import { del } from "@vercel/blob";
import { requireUserOrg } from "@/lib/supabase/org";
import { createGitBlob, isAllowedFilePath, PortfolioError } from "@/lib/portfolio/github";
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "@/lib/portfolio/limits";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  let blobUrl = "";
  try {
    const body = (await request.json()) as { path?: string; data?: string; blobUrl?: string };
    const path = String(body.path || "");
    if (!isAllowedFilePath(path)) throw new PortfolioError("Nombre de archivo no válido.", 400);

    let base64: string;
    if (typeof body.data === "string") {
      if (!path.startsWith("public/images/cms/")) throw new PortfolioError("Ruta no válida.", 400);
      base64 = body.data;
      if (base64.length * 0.75 > MAX_IMAGE_BYTES) throw new PortfolioError("La imagen pesa demasiado.", 413);
    } else if (typeof body.blobUrl === "string") {
      blobUrl = body.blobUrl;
      const host = new URL(blobUrl).hostname;
      if (!host.endsWith(".public.blob.vercel-storage.com")) throw new PortfolioError("Origen no válido.", 400);
      if (!path.startsWith("public/media/")) throw new PortfolioError("Ruta no válida.", 400);
      const res = await fetch(blobUrl, { cache: "no-store" });
      if (!res.ok) throw new PortfolioError("No se pudo leer el vídeo subido.", 502);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > MAX_VIDEO_BYTES) throw new PortfolioError("El vídeo pesa más de 70 MB.", 413);
      base64 = buf.toString("base64");
    } else {
      throw new PortfolioError("Falta el archivo.", 400);
    }

    const sha = await createGitBlob(base64);
    return NextResponse.json({ path, sha });
  } catch (e) {
    if (e instanceof PortfolioError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("Portfolio file:", e);
    return NextResponse.json({ error: "No se pudo preparar el archivo." }, { status: 500 });
  } finally {
    if (blobUrl) await del(blobUrl).catch(() => undefined);
  }
}
