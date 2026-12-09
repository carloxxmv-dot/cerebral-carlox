import { NextResponse, type NextRequest } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { requireUserOrg } from "@/lib/supabase/org";
import { MAX_VIDEO_BYTES } from "@/lib/portfolio/limits";

export async function POST(request: NextRequest) {
  const ctx = await requireUserOrg();
  if (!ctx.ok) return ctx.response;
  try {
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith("portfolio-inbox/")) throw new Error("Ruta no válida");
        return {
          allowedContentTypes: ["video/mp4", "video/quicktime", "video/webm"],
          maximumSizeInBytes: MAX_VIDEO_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error("Portfolio blob:", e);
    return NextResponse.json({ error: "No se pudo preparar la subida del vídeo." }, { status: 400 });
  }
}
