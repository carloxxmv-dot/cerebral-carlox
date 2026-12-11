import { NextResponse } from "next/server";

interface StudioRequestBody {
  prompt?: string;
  model?: string;
  style?: string;
  format?: { label?: string; w?: number; h?: number };
  brand?: { name?: string; color?: string; handle?: string };
  assetCount?: number;
  targetLayerName?: string | null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as StudioRequestBody;
    const prompt = (body.prompt || "").trim();
    if (!prompt) {
      return NextResponse.json({ error: "Prompt requerido" }, { status: 400 });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const wantsNewImage =
      body.model === "gemini-image" ||
      /genera(r)? (una )?imagen|ilustraci[oó]n nueva|crea una foto/i.test(prompt);

    if (wantsNewImage && geminiKey) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp-image-generation:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `${prompt}. Diseño gráfico profesional para la marca ${body.brand?.name || "editorial"}.`,
                },
              ],
            },
          ],
          generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const parts = data.candidates?.[0]?.content?.parts || [];
        const imgPart = parts.find(
          (p: { inlineData?: { data?: string; mimeType?: string } }) =>
            p.inlineData?.data,
        );
        if (imgPart?.inlineData?.data) {
          return NextResponse.json({
            mode: "ai-image",
            author: "Gemini Imagen",
            imageDataUrl: `data:${imgPart.inlineData.mimeType || "image/png"};base64,${imgPart.inlineData.data}`,
          });
        }
      }
    }

    if (geminiKey) {
      const maxIdx = Math.max(0, (body.assetCount || 1) - 1);
      const systemText = `Eres director de arte en Cerebral Carlox. Responde SOLO JSON válido: {"reply":"frase corta en español","concepts":[{"title":"TITULAR CORTO","subtitle":"Subtítulo breve","kicker":"ETIQUETA","assetIndex":0}]}. Usa assetIndex entre 0 y ${maxIdx}. Estilo: ${body.style || "Marca"}. Formato: ${body.format?.w || 1080}x${body.format?.h || 1350}. Marca: ${body.brand?.name || "General"}.${body.targetLayerName ? ` Capa: ${body.targetLayerName}.` : ""}`;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemText }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const match = rawText.match(/\{[\s\S]*\}/);
        if (match) {
          return NextResponse.json({
            mode: "ai-text",
            author: "Gemini",
            parsed: JSON.parse(match[0]),
          });
        }
      }
    }

    return NextResponse.json({ mode: "local-fallback" });
  } catch (err) {
    console.error("Error en /api/social/studio:", err);
    return NextResponse.json(
      { error: "No se pudo procesar la petición de estudio" },
      { status: 500 },
    );
  }
}
