"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Eye,
  EyeOff,
  FolderOpen,
  Lock,
  Plus,
  Redo2,
  Send,
  Trash2,
  Undo2,
  Unlock,
  X,
} from "lucide-react";
import { Button, PageHeader } from "@/components/bc";
import { DEFAULT_BRAND_COLOR, uid, type Brand, type Post } from "@/lib/local/model";
import { readLocal, saveMedia, type LocalMedia } from "@/lib/local/media";
import { updateWorkspace, useWorkspace } from "@/lib/local/store";

type LayerType = "text" | "image";

interface StudioLayer {
  id: string;
  type: LayerType;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  visible: boolean;
  locked: boolean;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number;
  lineHeight?: number;
  align?: "left" | "center" | "right";
  color?: string;
  src?: string;
  fit?: "cover" | "contain";
  opacity?: number;
}

interface StudioArtboard {
  id: string;
  name: string;
  row: number;
  w: number;
  h: number;
  layers: StudioLayer[];
}

interface StudioMessage {
  id: string;
  author: string;
  role: "user" | "ai";
  text: string;
  thumbs: { artboardId: string; label: string; bg: string }[];
}

interface StudioAsset {
  id: string;
  name: string;
  src: string;
}

interface StudioProjectState {
  brandId: string;
  isTemp: boolean;
  artboards: StudioArtboard[];
  messages: StudioMessage[];
  extraAssets: StudioAsset[];
}

const FORMAT_PRESETS = [
  { label: "4:5", desc: "Post IG (1080×1350)", w: 1080, h: 1350 },
  { label: "9:16", desc: "Story / Reel (1080×1920)", w: 1080, h: 1920 },
  { label: "1:1", desc: "Cuadrado (1080×1080)", w: 1080, h: 1080 },
  { label: "16:9", desc: "Panorámico (1920×1080)", w: 1920, h: 1080 },
  { label: "A4", desc: "Cartel (1240×1754)", w: 1240, h: 1754 },
];

const STORAGE_KEY = "cc-content-studio-v1";

function makeBackdropSvg(c1: string, c2: string, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="800" height="1000" fill="url(#g)"/><circle cx="560" cy="260" r="180" fill="#ffffff" opacity="0.14"/><text x="36" y="960" fill="#ffffff" opacity="0.2" font-family="sans-serif" font-size="22">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function createLayers(
  title: string,
  subtitle: string,
  kicker: string,
  bgSrc: string,
  brandName: string,
  accentColor: string,
  w: number,
  h: number,
): StudioLayer[] {
  const s = w / 1080;
  return [
    {
      id: uid(),
      type: "text",
      name: "Titular",
      text: title,
      x: Math.round(72 * s),
      y: Math.round(h * 0.56),
      w: Math.round(w - 144 * s),
      h: Math.round(220 * s),
      fontSize: Math.round(74 * s),
      fontFamily: "var(--font-ui)",
      fontWeight: 600,
      lineHeight: 1.04,
      align: "left",
      color: "#FFFFFF",
      visible: true,
      locked: false,
    },
    {
      id: uid(),
      type: "text",
      name: "Subtítulo",
      text: subtitle,
      x: Math.round(72 * s),
      y: Math.round(h * 0.77),
      w: Math.round(w - 144 * s),
      h: Math.round(90 * s),
      fontSize: Math.round(30 * s),
      fontFamily: "var(--font-ui)",
      fontWeight: 400,
      lineHeight: 1.3,
      align: "left",
      color: "#ECECEC",
      visible: true,
      locked: false,
    },
    {
      id: uid(),
      type: "text",
      name: "Etiqueta",
      text: kicker,
      x: Math.round(72 * s),
      y: Math.round(78 * s),
      w: Math.round(480 * s),
      h: Math.round(48 * s),
      fontSize: Math.round(22 * s),
      fontFamily: "var(--font-ui)",
      fontWeight: 600,
      lineHeight: 1.2,
      align: "left",
      color: accentColor || DEFAULT_BRAND_COLOR,
      visible: true,
      locked: false,
    },
    {
      id: uid(),
      type: "text",
      name: "Marca",
      text: brandName.toUpperCase(),
      x: Math.round(72 * s),
      y: Math.round(h - 110 * s),
      w: Math.round(420 * s),
      h: Math.round(44 * s),
      fontSize: Math.round(22 * s),
      fontFamily: "var(--font-ui)",
      fontWeight: 600,
      lineHeight: 1.1,
      align: "left",
      color: "#FFFFFF",
      visible: true,
      locked: false,
    },
    {
      id: uid(),
      type: "image",
      name: "Fondo",
      src: bgSrc,
      fit: "cover",
      opacity: 1,
      x: 0,
      y: 0,
      w,
      h,
      visible: true,
      locked: false,
    },
  ];
}

export function ContentStudio() {
  const workspace = useWorkspace();
  const [viewMode, setViewMode] = useState<"hub" | "editor">("hub");
  const [activeBrandId, setActiveBrandId] = useState<string>(
    workspace.selectedBrandId || workspace.brands[0]?.id || "temp",
  );
  const [studioMap, setStudioMap] = useState<Record<string, StudioProjectState>>({});
  const [brandMediaMap, setBrandMediaMap] = useState<Record<string, StudioAsset[]>>({});
  const [activeArtboardId, setActiveArtboardId] = useState<string | null>(null);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [targetLayerInChat, setTargetLayerInChat] = useState<boolean>(true);
  const [inspectorTab, setInspectorTab] = useState<"layers" | "brand">("layers");
  const [zoomMode, setZoomMode] = useState<"fit" | number>("fit");
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [chatModel, setChatModel] = useState("auto");
  const [chatStyle, setChatStyle] = useState<"Marca" | "Libre" | "Referencia">("Marca");
  const [chatFormat, setChatFormat] = useState(FORMAT_PRESETS[0]);
  const [customW, setCustomW] = useState(1200);
  const [customH, setCustomH] = useState(1500);
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<StudioAsset[]>([]);
  const [showFolderPicker, setShowFolderPicker] = useState(false);
  const [showCustomSize, setShowCustomSize] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [undoStack, setUndoStack] = useState<StudioArtboard[][]>([]);
  const [redoStack, setRedoStack] = useState<StudioArtboard[][]>([]);
  const [guides, setGuides] = useState<{ v: boolean; h: boolean }>({ v: false, h: false });
  const [dragLayerIdx, setDragLayerIdx] = useState<number | null>(null);
  const [newBrandName, setNewBrandName] = useState("");
  const [newBrandHandle, setNewBrandHandle] = useState("");
  const [showNewBrand, setShowNewBrand] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setStudioMap(JSON.parse(raw));
      }
    } catch {
      setStudioMap({});
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(studioMap));
    } catch {
      setStatusMsg("No se pudo guardar el estado local del estudio.");
    }
  }, [studioMap]);

  useEffect(() => {
    let alive = true;
    const mediaIdsByBrand: Record<string, string[]> = {};
    workspace.posts.forEach((p) => {
      if (!mediaIdsByBrand[p.brandId]) mediaIdsByBrand[p.brandId] = [];
      p.mediaIds.forEach((id) => {
        if (!mediaIdsByBrand[p.brandId].includes(id)) {
          mediaIdsByBrand[p.brandId].push(id);
        }
      });
    });

    const loadAll = async () => {
      const next: Record<string, StudioAsset[]> = {};
      for (const [bId, ids] of Object.entries(mediaIdsByBrand)) {
        const assets: StudioAsset[] = [];
        for (const id of ids.slice(0, 12)) {
          const item = await readLocal<LocalMedia>("files", id);
          if (item && item.type.startsWith("image/")) {
            assets.push({
              id,
              name: item.name || "imagen",
              src: URL.createObjectURL(item.blob),
            });
          }
        }
        next[bId] = assets;
      }
      if (alive) setBrandMediaMap(next);
    };

    void loadAll();
    return () => {
      alive = false;
    };
  }, [workspace.posts]);

  const activeBrand: Brand | null = useMemo(
    () => workspace.brands.find((b) => b.id === activeBrandId) || null,
    [workspace.brands, activeBrandId],
  );

  const currentProject: StudioProjectState = useMemo(() => {
    if (studioMap[activeBrandId]) return studioMap[activeBrandId];
    return {
      brandId: activeBrandId,
      isTemp: activeBrandId === "temp",
      artboards: [],
      messages: [],
      extraAssets: [],
    };
  }, [studioMap, activeBrandId]);

  const projectAssets: StudioAsset[] = useMemo(() => {
    const brandColor = activeBrand?.color || DEFAULT_BRAND_COLOR;
    const brandName = activeBrand?.name || "Proyecto temporal";
    const fromPosts = brandMediaMap[activeBrandId] || [];
    const extras = currentProject.extraAssets || [];
    const combined = [...fromPosts, ...extras];
    if (combined.length > 0) return combined;
    return [
      {
        id: "base-1",
        name: "fondo-marca.svg",
        src: makeBackdropSvg("#14171F", brandColor, brandName.toUpperCase()),
      },
      {
        id: "base-2",
        name: "fondo-oscuro.svg",
        src: makeBackdropSvg("#0F172A", "#334155", brandName.toUpperCase()),
      },
    ];
  }, [activeBrand, activeBrandId, brandMediaMap, currentProject.extraAssets]);

  const activeArtboard = useMemo(
    () =>
      currentProject.artboards.find((a) => a.id === activeArtboardId) ||
      currentProject.artboards[0] ||
      null,
    [currentProject.artboards, activeArtboardId],
  );

  const selectedLayer = useMemo(
    () => activeArtboard?.layers.find((l) => l.id === selectedLayerId) || null,
    [activeArtboard, selectedLayerId],
  );

  const updateProject = useCallback(
    (updater: (prev: StudioProjectState) => StudioProjectState) => {
      setStudioMap((prev) => {
        const base: StudioProjectState = prev[activeBrandId] || {
          brandId: activeBrandId,
          isTemp: activeBrandId === "temp",
          artboards: [],
          messages: [],
          extraAssets: [],
        };
        return { ...prev, [activeBrandId]: updater(base) };
      });
    },
    [activeBrandId],
  );

  const pushHistory = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-24), structuredClone(currentProject.artboards)]);
    setRedoStack([]);
  }, [currentProject.artboards]);

  const handleUndo = useCallback(() => {
    if (!undoStack.length) return;
    const prevBoards = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, structuredClone(currentProject.artboards)]);
    setUndoStack((u) => u.slice(0, -1));
    updateProject((p) => ({ ...p, artboards: prevBoards }));
    setSelectedLayerId(null);
  }, [undoStack, currentProject.artboards, updateProject]);

  const handleRedo = useCallback(() => {
    if (!redoStack.length) return;
    const nextBoards = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, structuredClone(currentProject.artboards)]);
    setRedoStack((r) => r.slice(0, -1));
    updateProject((p) => ({ ...p, artboards: nextBoards }));
    setSelectedLayerId(null);
  }, [redoStack, currentProject.artboards, updateProject]);

  const openWorkspaceForBrand = (brandId: string) => {
    setActiveBrandId(brandId);
    if (brandId !== "temp") {
      updateWorkspace((w) => ({ ...w, selectedBrandId: brandId }));
    }
    const existing = studioMap[brandId];
    setActiveArtboardId(existing?.artboards[0]?.id || null);
    setSelectedLayerId(null);
    setUndoStack([]);
    setRedoStack([]);
    setViewMode("editor");
  };

  const handleCreateBrand = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newBrandName.trim();
    if (!name) return;
    const newId = uid();
    const brand: Brand = {
      id: newId,
      isDemo: false,
      name,
      color: DEFAULT_BRAND_COLOR,
      handle: newBrandHandle.trim() || `@${name.toLowerCase().replace(/\s+/g, "")}`,
      timezone: "Europe/Madrid",
    };
    updateWorkspace((w) => ({
      ...w,
      brands: [...w.brands, brand],
      selectedBrandId: newId,
    }));
    setNewBrandName("");
    setNewBrandHandle("");
    setShowNewBrand(false);
    openWorkspaceForBrand(newId);
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const added: StudioAsset[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      const mediaId = await saveMedia(file);
      const url = URL.createObjectURL(file);
      added.push({ id: mediaId, name: file.name, src: url });
    }
    if (added.length) {
      updateProject((p) => ({
        ...p,
        extraAssets: [...added, ...p.extraAssets],
      }));
      setAttachments((prev) => [...prev, ...added]);
    }
  };

  const handleSendChat = async (customText?: string) => {
    const text = (customText ?? prompt).trim();
    if (!text && !attachments.length) return;
    const userText = text || "Usa estas referencias para crear opciones.";
    if (!customText) setPrompt("");

    const usedAtts = [...attachments];
    setAttachments([]);
    const userMsg: StudioMessage = {
      id: uid(),
      author: "Tú",
      role: "user",
      text: userText,
      thumbs: [],
    };
    updateProject((p) => ({ ...p, messages: [...p.messages, userMsg] }));
    setBusy(true);

    const brandName = activeBrand?.name || "Proyecto temporal";
    const accent = activeBrand?.color || DEFAULT_BRAND_COLOR;
    const lower = userText.toLowerCase();
    const editingLayer = selectedLayer && targetLayerInChat ? selectedLayer : null;

    try {
      pushHistory();
      const res = await fetch("/api/social/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: userText,
          model: chatModel,
          style: chatStyle,
          format: chatFormat,
          brand: {
            name: brandName,
            color: accent,
            handle: activeBrand?.handle || "",
          },
          assetCount: projectAssets.length,
          targetLayerName: editingLayer?.name || null,
        }),
      });
      const apiData = res.ok ? await res.json() : { mode: "local-fallback" };

      if (apiData.mode === "ai-image" && apiData.imageDataUrl) {
        const abId = uid();
        const ab: StudioArtboard = {
          id: abId,
          name: `Concepto ${String.fromCharCode(65 + currentProject.artboards.length)}`,
          row: currentProject.artboards.length
            ? Math.max(...currentProject.artboards.map((a) => a.row)) + 1
            : 0,
          w: chatFormat.w,
          h: chatFormat.h,
          layers: createLayers(
            brandName.toUpperCase(),
            userText.slice(0, 52),
            chatStyle.toUpperCase(),
            apiData.imageDataUrl,
            brandName,
            accent,
            chatFormat.w,
            chatFormat.h,
          ),
        };
        updateProject((p) => ({
          ...p,
          artboards: [...p.artboards, ab],
          messages: [
            ...p.messages,
            {
              id: uid(),
              author: apiData.author || "Gemini Imagen",
              role: "ai",
              text: `He generado una imagen nueva en ${chatFormat.w}×${chatFormat.h} px.`,
              thumbs: [{ artboardId: abId, label: ab.name.slice(-1), bg: apiData.imageDataUrl }],
            },
          ],
        }));
        setActiveArtboardId(abId);
        return;
      }

      if (editingLayer && activeArtboard) {
        let reply = `He actualizado «${editingLayer.name}».`;
        const updatedBoards = currentProject.artboards.map((ab) => {
          if (ab.id !== activeArtboard.id) return ab;
          return {
            ...ab,
            layers: ab.layers.map((l) => {
              if (l.id !== editingLayer.id) return l;
              if (/grande|aumenta|sube/i.test(lower) && l.type === "text") {
                const nextSize = Math.round((l.fontSize || 48) * 1.2);
                reply = `Tamaño de «${l.name}» ajustado a ${nextSize} px.`;
                return { ...l, fontSize: nextSize };
              }
              if (/peque|reduce|baja/i.test(lower) && l.type === "text") {
                const nextSize = Math.max(14, Math.round((l.fontSize || 48) * 0.85));
                reply = `Tamaño de «${l.name}» reducido a ${nextSize} px.`;
                return { ...l, fontSize: nextSize };
              }
              if (l.type === "image") {
                const nextSrc = usedAtts[0]?.src || projectAssets[0]?.src || l.src;
                reply = "Imagen de fondo actualizada con un recurso del proyecto.";
                return { ...l, src: nextSrc };
              }
              return { ...l, text: userText.slice(0, 80) };
            }),
          };
        });
        updateProject((p) => ({
          ...p,
          artboards: updatedBoards,
          messages: [
            ...p.messages,
            { id: uid(), author: apiData.author || "Estudio", role: "ai", text: reply, thumbs: [] },
          ],
        }));
        return;
      }

      const concepts =
        apiData.mode === "ai-text" && Array.isArray(apiData.parsed?.concepts) && apiData.parsed.concepts.length
          ? apiData.parsed.concepts
          : [
              { title: "NUEVA PROPUESTA", subtitle: userText.slice(0, 54), kicker: brandName.toUpperCase(), assetIndex: 0 },
              { title: "EDICIÓN DIRECTA", subtitle: "Ajusta capas, texto y formato en el lienzo", kicker: chatStyle.toUpperCase(), assetIndex: 1 },
            ];

      const nextRow = currentProject.artboards.length
        ? Math.max(...currentProject.artboards.map((a) => a.row)) + 1
        : 0;
      const newBoards: StudioArtboard[] = [];
      const thumbs: { artboardId: string; label: string; bg: string }[] = [];

      concepts.slice(0, 3).forEach(
        (c: { title?: string; subtitle?: string; kicker?: string; assetIndex?: number }, idx: number) => {
          const asset =
            usedAtts[idx] ||
            projectAssets[(c.assetIndex ?? idx) % projectAssets.length];
          const abId = uid();
          const letter = String.fromCharCode(65 + currentProject.artboards.length + idx);
          newBoards.push({
            id: abId,
            name: `Concepto ${letter}`,
            row: nextRow,
            w: chatFormat.w,
            h: chatFormat.h,
            layers: createLayers(
              c.title || "TITULAR",
              c.subtitle || userText.slice(0, 50),
              c.kicker || brandName.toUpperCase(),
              asset.src,
              brandName,
              accent,
              chatFormat.w,
              chatFormat.h,
            ),
          });
          thumbs.push({ artboardId: abId, label: letter, bg: asset.src });
        },
      );

      updateProject((p) => ({
        ...p,
        artboards: [...p.artboards, ...newBoards],
        messages: [
          ...p.messages,
          {
            id: uid(),
            author: apiData.author || "Estudio local",
            role: "ai",
            text:
              apiData.parsed?.reply ||
              `He compuesto ${newBoards.length} conceptos en ${chatFormat.w}×${chatFormat.h} px usando los recursos del proyecto.`,
            thumbs,
          },
        ],
      }));
      if (newBoards[0]) setActiveArtboardId(newBoards[0].id);
    } catch {
      setStatusMsg("No se pudo generar el concepto en este momento.");
    } finally {
      setBusy(false);
    }
  };

  const renderArtboardToBlob = async (ab: StudioArtboard): Promise<Blob | null> => {
    const canvas = document.createElement("canvas");
    canvas.width = ab.w;
    canvas.height = ab.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#1B1B1C";
    ctx.fillRect(0, 0, ab.w, ab.h);

    for (const layer of [...ab.layers].reverse()) {
      if (!layer.visible) continue;
      if (layer.type === "image" && layer.src) {
        await new Promise<void>((resolve) => {
          const img = new window.Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            ctx.save();
            ctx.globalAlpha = layer.opacity ?? 1;
            const scale =
              layer.fit === "contain"
                ? Math.min(ab.w / img.width, ab.h / img.height)
                : Math.max(ab.w / img.width, ab.h / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, (ab.w - dw) / 2, (ab.h - dh) / 2, dw, dh);
            ctx.restore();
            resolve();
          };
          img.onerror = () => resolve();
          img.src = layer.src || "";
        });
        const grad = ctx.createLinearGradient(0, 0, 0, ab.h);
        grad.addColorStop(0, "rgba(0,0,0,0.35)");
        grad.addColorStop(0.55, "rgba(0,0,0,0.1)");
        grad.addColorStop(1, "rgba(0,0,0,0.68)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, ab.w, ab.h);
      } else if (layer.type === "text") {
        ctx.save();
        ctx.fillStyle = layer.color || "#FFFFFF";
        ctx.font = `${layer.fontWeight || 500} ${layer.fontSize || 48}px sans-serif`;
        ctx.textBaseline = "top";
        ctx.textAlign = layer.align || "left";
        const tx =
          layer.align === "center"
            ? layer.x + layer.w / 2
            : layer.align === "right"
              ? layer.x + layer.w
              : layer.x;
        const words = String(layer.text || "").split(/\s+/);
        let line = "";
        let y = layer.y;
        const lh = (layer.fontSize || 48) * (layer.lineHeight || 1.15);
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (ctx.measureText(test).width > layer.w && line) {
            ctx.fillText(line, tx, y);
            line = w;
            y += lh;
          } else {
            line = test;
          }
        }
        if (line) ctx.fillText(line, tx, y);
        ctx.restore();
      }
    }

    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  };

  const handleExportPng = async () => {
    if (!activeArtboard) return;
    const blob = await renderArtboardToBlob(activeArtboard);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeArtboard.name.replace(/\s+/g, "-").toLowerCase()}.png`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`PNG exportado (${activeArtboard.w}×${activeArtboard.h} px).`);
  };

  const handleSaveAsSocialDraft = async () => {
    if (!activeArtboard) return;
    const targetBrandId = activeBrand?.id || workspace.brands[0]?.id;
    if (!targetBrandId) {
      setStatusMsg("Crea o selecciona una marca primero para guardar el borrador en Publicaciones.");
      return;
    }
    const blob = await renderArtboardToBlob(activeArtboard);
    if (!blob) return;
    const file = new File([blob], `${activeArtboard.name}.png`, { type: "image/png" });
    const mediaId = await saveMedia(file);
    const titleLayer = activeArtboard.layers.find((l) => l.name === "Titular");
    const subLayer = activeArtboard.layers.find((l) => l.name === "Subtítulo");
    const now = new Date().toISOString();
    const post: Post = {
      id: uid(),
      isDemo: false,
      brandId: targetBrandId,
      title: titleLayer?.text || activeArtboard.name,
      caption: subLayer?.text || "",
      network: "instagram",
      format: activeArtboard.h > activeArtboard.w * 1.5 ? "story" : "post",
      status: "draft",
      scheduledAt: "",
      mediaIds: [mediaId],
      publishedUrl: "",
      tags: ["studio"],
      createdAt: now,
      updatedAt: now,
    };
    updateWorkspace((w) => ({ ...w, posts: [post, ...w.posts] }));
    setStatusMsg("Pieza guardada como borrador en Publicaciones.");
  };

  const updateLayer = (layerId: string, patch: Partial<StudioLayer>) => {
    if (!activeArtboard) return;
    updateProject((p) => ({
      ...p,
      artboards: p.artboards.map((ab) =>
        ab.id === activeArtboard.id
          ? {
              ...ab,
              layers: ab.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
            }
          : ab,
      ),
    }));
  };

  const startLayerDrag = (e: React.MouseEvent, ab: StudioArtboard, layer: StudioLayer, scale: number) => {
    if (layer.locked) return;
    e.stopPropagation();
    setActiveArtboardId(ab.id);
    setSelectedLayerId(layer.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = layer.x;
    const origY = layer.y;
    let pushed = false;

    const onMove = (ev: MouseEvent) => {
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      if (!pushed && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        pushHistory();
        pushed = true;
      }
      let nx = Math.round(origX + dx);
      let ny = Math.round(origY + dy);
      const cx = ab.w / 2 - layer.w / 2;
      const cy = ab.h / 2 - layer.h / 2;
      const hitV = Math.abs(nx - cx) < 18;
      const hitH = Math.abs(ny - cy) < 18;
      if (hitV) nx = Math.round(cx);
      if (hitH) ny = Math.round(cy);
      setGuides({ v: hitV, h: hitH });
      updateLayer(layer.id, { x: nx, y: ny });
    };

    const onUp = () => {
      setGuides({ v: false, h: false });
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const startLayerResize = (e: React.MouseEvent, layer: StudioLayer, scale: number) => {
    e.stopPropagation();
    pushHistory();
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = layer.w;
    const origH = layer.h;
    const origFont = layer.fontSize || 48;

    const onMove = (ev: MouseEvent) => {
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      const nextW = Math.max(80, Math.round(origW + dx));
      const nextH = Math.max(32, Math.round(origH + dy));
      const ratio = nextW / origW;
      updateLayer(layer.id, {
        w: nextW,
        h: nextH,
        fontSize: layer.type === "text" ? Math.max(12, Math.round(origFont * ratio)) : layer.fontSize,
      });
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const scale = zoomMode === "fit" ? 0.34 : zoomMode;

  if (viewMode === "hub") {
    return (
      <div className="cc-studio-hub">
        <PageHeader
          eyebrow="Redes sociales"
          title="Content Studio"
          description="Elige una marca del espacio o abre un lienzo temporal."
          actions={
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => openWorkspaceForBrand("temp")}>
                Proyecto temporal
              </Button>
              <Button onClick={() => setShowNewBrand((v) => !v)}>
                <Plus size={15} /> Nueva marca
              </Button>
            </div>
          }
        />

        {showNewBrand ? (
          <form className="cc-studio-new-brand" onSubmit={handleCreateBrand}>
            <input
              type="text"
              placeholder="Nombre de la marca o proyecto"
              value={newBrandName}
              onChange={(e) => setNewBrandName(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="@usuario"
              value={newBrandHandle}
              onChange={(e) => setNewBrandHandle(e.target.value)}
            />
            <Button type="submit">Crear y abrir</Button>
          </form>
        ) : null}

        <div className="cc-studio-rows">
          {workspace.brands.map((b) => {
            const proj = studioMap[b.id];
            const postsCount = workspace.posts.filter((p) => p.brandId === b.id).length;
            const thumbs = proj?.artboards.slice(0, 4) || [];
            return (
              <button
                key={b.id}
                type="button"
                className="cc-studio-row"
                onClick={() => openWorkspaceForBrand(b.id)}
              >
                <div className="cc-studio-row-head">
                  <span className="cc-studio-row-name">{b.name}</span>
                  <span
                    className="cc-studio-dot"
                    style={{ background: b.color || DEFAULT_BRAND_COLOR }}
                  />
                  <span className="cc-studio-row-meta">
                    {b.handle || "Sin usuario"} · {postsCount} publicaciones
                  </span>
                </div>
                <div className="cc-studio-thumbs">
                  {thumbs.length ? (
                    thumbs.map((ab) => {
                      const bg = ab.layers.find((l) => l.type === "image");
                      return (
                        <div
                          key={ab.id}
                          className="cc-studio-thumb"
                          style={{ backgroundImage: bg?.src ? `url('${bg.src}')` : undefined }}
                        >
                          <span>{ab.name}</span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="cc-studio-thumb cc-studio-thumb-empty">
                      <span>Abrir estudio</span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}

          <button
            type="button"
            className="cc-studio-row"
            onClick={() => openWorkspaceForBrand("temp")}
          >
            <div className="cc-studio-row-head">
              <span className="cc-studio-row-name">Proyecto temporal</span>
              <span className="cc-studio-row-meta">Sin guardar en marcas</span>
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cc-studio-shell">
      <header className="cc-studio-topbar">
        <div className="cc-studio-top-left">
          <button
            type="button"
            className="cc-studio-icon-btn"
            title="Volver a marcas"
            onClick={() => setViewMode("hub")}
          >
            <FolderOpen size={15} />
          </button>
          <select
            aria-label="Marca activa"
            className="cc-studio-brand-select"
            value={activeBrandId}
            onChange={(e) => openWorkspaceForBrand(e.target.value)}
          >
            {workspace.brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
            <option value="temp">Proyecto temporal (Sin guardar)</option>
          </select>
        </div>

        <div className="cc-studio-top-center">
          <select
            aria-label="Zoom"
            className="cc-studio-plain-select"
            value={String(zoomMode)}
            onChange={(e) =>
              setZoomMode(e.target.value === "fit" ? "fit" : Number(e.target.value))
            }
          >
            <option value="fit">Ajustar</option>
            <option value="0.25">25%</option>
            <option value="0.35">35%</option>
            <option value="0.5">50%</option>
            <option value="0.75">75%</option>
          </select>
          <label className="cc-studio-check">
            <input
              type="checkbox"
              checked={showSafeZones}
              onChange={(e) => setShowSafeZones(e.target.checked)}
            />
            <span>Zonas seguras</span>
          </label>
          <button
            type="button"
            className="cc-studio-icon-btn"
            disabled={!undoStack.length}
            onClick={handleUndo}
            title="Deshacer"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            className="cc-studio-icon-btn"
            disabled={!redoStack.length}
            onClick={handleRedo}
            title="Rehacer"
          >
            <Redo2 size={14} />
          </button>
        </div>

        <div className="cc-studio-top-right">
          <Button variant="secondary" onClick={handleSaveAsSocialDraft}>
            Guardar borrador
          </Button>
          <Button onClick={handleExportPng}>Exportar PNG</Button>
        </div>
      </header>

      {statusMsg ? (
        <div role="status" className="cc-studio-status">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg("")} aria-label="Cerrar aviso">
            <X size={13} />
          </button>
        </div>
      ) : null}

      <div className="cc-studio-workspace">
        <aside className="cc-studio-chat">
          <div className="cc-studio-panel-head">
            <span>Conversación</span>
          </div>

          <div className="cc-studio-messages">
            {!currentProject.messages.length ? (
              <div className="cc-studio-suggestions">
                {[
                  "Haz 2 conceptos de post con las imágenes del proyecto",
                  "Crea un cartel minimalista con titular grande",
                ].map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="cc-studio-suggestion"
                    onClick={() => void handleSendChat(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            ) : (
              currentProject.messages.map((m) => (
                <div key={m.id} className={`cc-studio-msg ${m.role}`}>
                  <div className="cc-studio-msg-author">{m.author}</div>
                  <div className="cc-studio-msg-text">{m.text}</div>
                  {m.thumbs.length ? (
                    <div className="cc-studio-msg-thumbs">
                      {m.thumbs.map((t) => (
                        <button
                          key={t.artboardId}
                          type="button"
                          className="cc-studio-msg-thumb"
                          style={{ backgroundImage: `url('${t.bg}')` }}
                          onClick={() => {
                            setActiveArtboardId(t.artboardId);
                            setSelectedLayerId(null);
                          }}
                        >
                          <span>{t.label}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>

          <div className="cc-studio-composer">
            {selectedLayer && targetLayerInChat ? (
              <div className="cc-studio-target">
                <span>↳ {selectedLayer.name}</span>
                <button
                  type="button"
                  onClick={() => setTargetLayerInChat(false)}
                  aria-label="Desvincular capa"
                >
                  <X size={12} />
                </button>
              </div>
            ) : null}

            {attachments.length ? (
              <div className="cc-studio-attachments">
                {attachments.map((att, idx) => (
                  <div
                    key={`${att.id}-${idx}`}
                    className="cc-studio-att"
                    style={{ backgroundImage: `url('${att.src}')` }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Quitar adjunto"
                    >
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {showFolderPicker ? (
              <div className="cc-studio-folder-pop">
                <div className="cc-studio-folder-pop-head">
                  <span>Recursos del proyecto</span>
                  <button type="button" onClick={() => setShowFolderPicker(false)}>
                    <X size={12} />
                  </button>
                </div>
                <div className="cc-studio-folder-grid">
                  {projectAssets.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className="cc-studio-folder-item"
                      onClick={() => {
                        setAttachments((prev) => [...prev, a]);
                        setShowFolderPicker(false);
                      }}
                    >
                      <div
                        className="cc-studio-folder-img"
                        style={{ backgroundImage: `url('${a.src}')` }}
                      />
                      <span>{a.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="cc-studio-input-box">
              <div className="cc-studio-input-row">
                <button
                  type="button"
                  className="cc-studio-icon-btn"
                  title="Adjuntar imagen o recurso"
                  onClick={() => setShowFolderPicker((v) => !v)}
                >
                  <Plus size={15} />
                </button>
                <button
                  type="button"
                  className="cc-studio-icon-btn"
                  title="Subir archivo"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ArrowUp size={14} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleUploadFiles(e.target.files)}
                />
                <textarea
                  rows={2}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendChat();
                    }
                  }}
                  placeholder="Pide un diseño, un cambio o pega una idea..."
                />
                <button
                  type="button"
                  className="cc-studio-send-btn"
                  disabled={busy}
                  onClick={() => void handleSendChat()}
                  title="Enviar"
                >
                  <Send size={14} />
                </button>
              </div>

              <div className="cc-studio-meta-row">
                <select
                  aria-label="Modelo"
                  value={chatModel}
                  onChange={(e) => setChatModel(e.target.value)}
                >
                  <option value="auto">Auto</option>
                  <option value="gemini-flash">Gemini Flash</option>
                  <option value="gemini-image">Gemini Imagen</option>
                </select>
                <select
                  aria-label="Formato"
                  value={chatFormat.label}
                  onChange={(e) => {
                    if (e.target.value === "custom") {
                      setShowCustomSize(true);
                      return;
                    }
                    setShowCustomSize(false);
                    const found = FORMAT_PRESETS.find((f) => f.label === e.target.value);
                    if (found) setChatFormat(found);
                  }}
                >
                  {FORMAT_PRESETS.map((f) => (
                    <option key={f.label} value={f.label}>
                      {f.label}
                    </option>
                  ))}
                  <option value="custom">Personalizado...</option>
                </select>
                <select
                  aria-label="Estilo"
                  value={chatStyle}
                  onChange={(e) =>
                    setChatStyle(e.target.value as "Marca" | "Libre" | "Referencia")
                  }
                >
                  <option value="Marca">Estilo: Marca</option>
                  <option value="Libre">Estilo: Libre</option>
                  <option value="Referencia">Estilo: Referencia</option>
                </select>
              </div>

              {showCustomSize ? (
                <div className="cc-studio-custom-size">
                  <input
                    type="number"
                    min={200}
                    max={4000}
                    value={customW}
                    onChange={(e) => setCustomW(Number(e.target.value) || 1080)}
                  />
                  <span>×</span>
                  <input
                    type="number"
                    min={200}
                    max={4000}
                    value={customH}
                    onChange={(e) => setCustomH(Number(e.target.value) || 1350)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setChatFormat({
                        label: `${customW}×${customH}`,
                        desc: "Personalizado",
                        w: customW,
                        h: customH,
                      });
                      setShowCustomSize(false);
                    }}
                  >
                    OK
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </aside>

        <section className="cc-studio-canvas">
          {!currentProject.artboards.length ? (
            <div className="cc-studio-canvas-empty">
              Describe lo que necesitas en el chat para generar conceptos sobre el lienzo.
            </div>
          ) : (
            <div className="cc-studio-artboards">
              {currentProject.artboards.map((ab) => {
                const isAbActive = ab.id === activeArtboard?.id;
                return (
                  <div
                    key={ab.id}
                    className={`cc-studio-ab-wrap ${isAbActive ? "is-active" : ""}`}
                  >
                    <button
                      type="button"
                      className="cc-studio-ab-label"
                      onClick={() => {
                        setActiveArtboardId(ab.id);
                        setSelectedLayerId(null);
                      }}
                    >
                      {ab.name} · {ab.w}×{ab.h}
                    </button>

                    <div
                      className="cc-studio-ab"
                      style={{
                        width: Math.round(ab.w * scale),
                        height: Math.round(ab.h * scale),
                      }}
                    >
                      {showSafeZones ? <div className="cc-studio-safe-zone" /> : null}
                      {isAbActive && guides.v ? <div className="cc-studio-guide-v" /> : null}
                      {isAbActive && guides.h ? <div className="cc-studio-guide-h" /> : null}

                      {[...ab.layers].reverse().map((layer) => {
                        if (!layer.visible) return null;
                        const isSel = isAbActive && selectedLayerId === layer.id;
                        if (layer.type === "image") {
                          return (
                            <div
                              key={layer.id}
                              className={`cc-studio-layer-bg ${isSel ? "is-selected" : ""}`}
                              style={{
                                backgroundImage: layer.src ? `url('${layer.src}')` : undefined,
                                backgroundSize: layer.fit || "cover",
                                opacity: layer.opacity ?? 1,
                              }}
                              onMouseDown={() => {
                                setActiveArtboardId(ab.id);
                                setSelectedLayerId(layer.id);
                                setTargetLayerInChat(true);
                              }}
                            />
                          );
                        }
                        return (
                          <div
                            key={layer.id}
                            className={`cc-studio-layer-text ${isSel ? "is-selected" : ""}`}
                            style={{
                              left: layer.x * scale,
                              top: layer.y * scale,
                              width: layer.w * scale,
                              minHeight: layer.h * scale,
                              fontSize: (layer.fontSize || 48) * scale,
                              fontWeight: layer.fontWeight || 500,
                              lineHeight: layer.lineHeight || 1.15,
                              textAlign: layer.align || "left",
                              color: layer.color || "#FFFFFF",
                            }}
                            onMouseDown={(e) => {
                              setTargetLayerInChat(true);
                              startLayerDrag(e, ab, layer, scale);
                            }}
                          >
                            {layer.text}
                            {isSel && !layer.locked ? (
                              <span
                                className="cc-studio-handle-se"
                                onMouseDown={(e) => startLayerResize(e, layer, scale)}
                              />
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="cc-studio-inspector">
          <div className="cc-studio-ins-tabs">
            <button
              type="button"
              className={inspectorTab === "layers" ? "active" : ""}
              onClick={() => setInspectorTab("layers")}
            >
              Capas
            </button>
            <button
              type="button"
              className={inspectorTab === "brand" ? "active" : ""}
              onClick={() => setInspectorTab("brand")}
            >
              Marca
            </button>
          </div>

          {inspectorTab === "layers" ? (
            <div className="cc-studio-ins-body">
              <div className="cc-studio-layers-list">
                {activeArtboard?.layers.map((l, idx) => (
                  <div
                    key={l.id}
                    draggable
                    onDragStart={() => setDragLayerIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragLayerIdx === null || dragLayerIdx === idx || !activeArtboard) return;
                      pushHistory();
                      const next = [...activeArtboard.layers];
                      const [moved] = next.splice(dragLayerIdx, 1);
                      next.splice(idx, 0, moved);
                      updateProject((p) => ({
                        ...p,
                        artboards: p.artboards.map((ab) =>
                          ab.id === activeArtboard.id ? { ...ab, layers: next } : ab,
                        ),
                      }));
                      setDragLayerIdx(null);
                    }}
                    className={`cc-studio-layer-row ${selectedLayerId === l.id ? "selected" : ""} ${!l.visible ? "is-hidden" : ""}`}
                    onClick={() => {
                      setSelectedLayerId(l.id);
                      setTargetLayerInChat(true);
                    }}
                  >
                    <span className="cc-studio-layer-name">{l.name}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        pushHistory();
                        updateLayer(l.id, { visible: !l.visible });
                      }}
                      title="Mostrar u ocultar"
                    >
                      {l.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateLayer(l.id, { locked: !l.locked });
                      }}
                      title="Bloquear"
                    >
                      {l.locked ? <Lock size={13} /> : <Unlock size={13} />}
                    </button>
                  </div>
                ))}
              </div>

              <div className="cc-studio-props">
                {!selectedLayer ? (
                  <div className="cc-studio-empty-prop">Selecciona una capa para editarla.</div>
                ) : selectedLayer.type === "text" ? (
                  <div className="cc-studio-prop-stack">
                    <textarea
                      rows={2}
                      value={selectedLayer.text || ""}
                      onChange={(e) => updateLayer(selectedLayer.id, { text: e.target.value })}
                    />
                    <div className="cc-studio-prop-grid">
                      <label>
                        <span>X</span>
                        <input
                          type="number"
                          value={selectedLayer.x}
                          onChange={(e) => updateLayer(selectedLayer.id, { x: Number(e.target.value) })}
                        />
                      </label>
                      <label>
                        <span>Y</span>
                        <input
                          type="number"
                          value={selectedLayer.y}
                          onChange={(e) => updateLayer(selectedLayer.id, { y: Number(e.target.value) })}
                        />
                      </label>
                      <label>
                        <span>Tam</span>
                        <input
                          type="number"
                          min={10}
                          max={240}
                          value={selectedLayer.fontSize || 48}
                          onChange={(e) =>
                            updateLayer(selectedLayer.id, { fontSize: Number(e.target.value) })
                          }
                        />
                      </label>
                      <label>
                        <span>Color</span>
                        <input
                          type="color"
                          value={selectedLayer.color || "#FFFFFF"}
                          onChange={(e) => updateLayer(selectedLayer.id, { color: e.target.value })}
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="cc-studio-prop-stack">
                    <label>
                      <span>Opacidad</span>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={Math.round((selectedLayer.opacity ?? 1) * 100)}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, {
                            opacity: Number(e.target.value) / 100,
                          })
                        }
                      />
                    </label>
                    <Button variant="secondary" onClick={() => setShowFolderPicker(true)}>
                      Cambiar imagen
                    </Button>
                  </div>
                )}

                {activeArtboard ? (
                  <button
                    type="button"
                    className="cc-studio-del-ab"
                    onClick={() => {
                      pushHistory();
                      updateProject((p) => ({
                        ...p,
                        artboards: p.artboards.filter((a) => a.id !== activeArtboard.id),
                      }));
                      setActiveArtboardId(null);
                      setSelectedLayerId(null);
                    }}
                  >
                    <Trash2 size={13} /> Eliminar concepto
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="cc-studio-brand-tab">
              <div className="cc-studio-brand-card">
                <strong>{activeBrand?.name || "Proyecto temporal"}</strong>
                <span>{activeBrand?.handle || "Sin usuario"}</span>
                <span>Zona: {activeBrand?.timezone || "Europe/Madrid"}</span>
              </div>
              {activeBrand ? (
                <label className="cc-studio-brand-color-row">
                  <span>Color de marca</span>
                  <input
                    type="color"
                    value={activeBrand.color || DEFAULT_BRAND_COLOR}
                    onChange={(e) =>
                      updateWorkspace((w) => ({
                        ...w,
                        brands: w.brands.map((b) =>
                          b.id === activeBrand.id ? { ...b, color: e.target.value } : b,
                        ),
                      }))
                    }
                  />
                </label>
              ) : null}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
