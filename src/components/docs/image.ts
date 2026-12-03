const MAX_SIDE = 1600;
const QUALITY = 0.82;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo leer la imagen."));
    img.src = src;
  });
}

function hasAlpha(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  try {
    const data = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < data.length; i += 16) if (data[i] < 250) return true;
  } catch {   }
  return false;
}

export async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("El archivo no es una imagen.");
  if ((file.type === "image/gif") && file.size < 400_000) {
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error("No se pudo leer la imagen."));
      r.readAsDataURL(file);
    });
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas no disponible.");
    ctx.drawImage(img, 0, 0, w, h);
    const alpha = file.type === "image/png" || file.type === "image/webp" ? hasAlpha(ctx, w, h) : false;
    const webp = canvas.toDataURL("image/webp", QUALITY);
    if (webp.startsWith("data:image/webp")) return webp;
    if (alpha) return canvas.toDataURL("image/png");
    const jpeg = document.createElement("canvas");
    jpeg.width = w;
    jpeg.height = h;
    const jctx = jpeg.getContext("2d");
    if (!jctx) throw new Error("Canvas no disponible.");
    jctx.fillStyle = "#FFFFFF";
    jctx.fillRect(0, 0, w, h);
    jctx.drawImage(canvas, 0, 0);
    return jpeg.toDataURL("image/jpeg", QUALITY);
  } finally {
    URL.revokeObjectURL(url);
  }
}
