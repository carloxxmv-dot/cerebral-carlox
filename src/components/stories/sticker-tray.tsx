"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DateField, TimeField, cx } from "@/components/bc";
import { madridDay, madridToIso } from "@/lib/local/dates";
import { measurer } from "./paint";
import { drawElement, elementSize, type Assets } from "./render";
import { defaultData, STICKER_LABEL, stickerSize } from "./stickers";
import { H, W, newId, type PhotoEl, type StickerEl, type StickerType, storyPixels } from "./types";
import { DoneButton, GlyphPhoto, GlyphPlus, GlyphSearch, GlyphX } from "./ui";


export const TRAY_ORDER: StickerType[] = [
  "location", "mention", "hashtag", "link", "time", "day", "date", "temperature",
  "question", "poll", "quiz", "slider", "countdown", "addyours",
];
export const NEEDS_INPUT = new Set<StickerType>(["location", "mention", "hashtag", "link", "temperature", "question", "poll", "quiz", "slider", "countdown", "addyours"]);

const SEARCH: Partial<Record<StickerType, string>> = {
  location: "ubicacion lugar sitio location", mention: "mencion usuario arroba @ mention", hashtag: "hashtag # etiqueta",
  link: "enlace link url web", time: "hora reloj time clock", day: "dia semana viernes friday lunes day", date: "fecha calendario date",
  temperature: "temperatura tiempo grados clima", question: "preguntas pregunta question", poll: "encuesta votar poll",
  quiz: "prueba quiz test", slider: "deslizador emoji slider", countdown: "cuenta atras countdown", addyours: "añade el tuyo add yours",
};

export const EMOJIS = Array.from(
  "😀😂🥹😍🥰😘😎🤩🥳😜🤪😇🙃😉😊🤔🤫🤭😴🥺😢😭😤😡🤯😱🫠🤤😋🤑🤠👀💀👻👽🤖💩🙈🙉🙊" +
  "❤️🧡💛💚💙💜🖤🤍🤎💔❣️💕💞💓💗💖💘💝🔥✨⭐️🌟💫⚡️💥💯💢💦💨🎉🎊🎁🎈🏆🥇👑💎💰💸" +
  "👍👎👏🙌🤝🙏💪✌️🤞🤟🤘👌🤌👈👉👆👇☝️✋👋🫶💅🫡" +
  "☀️🌙🌈☁️🌧️❄️🌊🌸🌹🌻🌴🍀🍁🍕🍔🍟🌮🍣🍩🍪🎂🍰🍦🍓🍉🍑🍒🥑☕️🍷🍸🍾🥂" +
  "📸🎥🎬🎧🎤🎵🎶📱💻⌚️💡📍📌✏️🖊️🖌️🎨✂️💉🩸🖤⛓️🗝️🔒🛍️🛒📦✈️🚗🏝️🏖️🗺️🏠"
).reduce<string[]>((acc, ch) => {
  if (/[️‍]/.test(ch) && acc.length) acc[acc.length - 1] += ch; else acc.push(ch);
  return acc;
}, []).filter((e) => e.trim());

function StickerTile({ type, lang, onPick }: { type: StickerType; lang: "es" | "en"; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const el: StickerEl = { id: "tile", kind: "sticker", type, variant: 0, data: { ...defaultData(type), lang }, x: 0, y: 0, scale: 1, rotation: 0 };
    const { w, h } = stickerSize(measurer(), el);
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cw = c.clientWidth * dpr, ch = c.clientHeight * dpr;
    c.width = cw; c.height = ch;
    const ctx = c.getContext("2d")!;
    const s = Math.min((cw * 0.9) / w, (ch * 0.86) / h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    drawElement(ctx, { ...el, x: cw / 2 / s, y: ch / 2 / s }, () => null);
  }, [type, lang]);
  return (
    <button type="button" onClick={onPick} title={STICKER_LABEL[type]} aria-label={STICKER_LABEL[type]}
      className="flex h-[72px] items-center justify-center rounded-xl transition-transform active:scale-95">
      <canvas ref={ref} className="h-full w-full" />
    </button>
  );
}

export function StickerTray({ onClose, onSticker, onEmoji, onPhoto, lang, onLang }: {
  onClose: () => void;
  onSticker: (type: StickerType) => void;
  onEmoji: (e: string) => void;
  onPhoto: (shape: PhotoEl["shape"]) => void;
  lang: "es" | "en";
  onLang: (l: "es" | "en") => void;
}) {
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(t); }, []);
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const query = norm(q.trim());
  const types = useMemo(() => TRAY_ORDER.filter((t) => !query || norm(`${STICKER_LABEL[t]} ${SEARCH[t] ?? ""}`).includes(query)), [query]);
  const showPhoto = !query || "foto imagen photo marco frame polaroid".includes(query);
  const emojis = query ? EMOJIS.filter((e) => q.includes(e)) : EMOJIS;

  return (
    <div className="absolute inset-0 z-40" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className={cx("absolute inset-0 bg-black/40 transition-opacity duration-200", shown ? "opacity-100" : "opacity-0")} onClick={onClose} />
      <div className={cx("absolute inset-x-0 bottom-0 flex h-[86%] flex-col rounded-t-[22px] bg-[#262626]/[.97] backdrop-blur-xl transition-transform duration-300 ease-out",
        shown ? "translate-y-0" : "translate-y-full")}>
        <div className="flex justify-center pb-2 pt-2.5"><span className="h-1 w-10 rounded-full bg-white/35" /></div>
        <div className="flex items-center gap-2 px-3 pb-3">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl bg-white/10 px-3 text-white/60">
            <GlyphSearch size={17} />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar"
              className="min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none placeholder:text-white/50" />
          </label>
          <button type="button" onClick={() => onLang(lang === "es" ? "en" : "es")} title="Idioma de los stickers de día y fecha"
            className="h-10 shrink-0 rounded-xl bg-white/10 px-3 text-[13px] font-semibold text-white">{lang === "es" ? "ES" : "EN"}</button>
        </div>
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          <div className="grid grid-cols-3 gap-x-2 gap-y-3">
            {showPhoto && (
              <>
                <button type="button" onClick={() => onPhoto("rounded")} className="flex h-[72px] items-center justify-center">
                  <span className="flex h-[48px] items-center gap-1.5 rounded-[12px] bg-white px-3 text-[13px] font-extrabold text-black shadow"><GlyphPhoto size={18} className="drop-shadow-none" />FOTO</span>
                </button>
                <button type="button" onClick={() => onPhoto("frame")} className="flex h-[72px] items-center justify-center">
                  <span className="flex h-[58px] w-[48px] flex-col rounded-[3px] bg-[#FBFAF7] p-[4px] pb-[12px] shadow -rotate-6"><span className="flex-1 rounded-[1px] bg-gradient-to-br from-[#8A3AB9] to-[#E95950]" /></span>
                  <span className="ml-2 text-[12px] font-extrabold text-white">MARCO</span>
                </button>
              </>
            )}
            {types.map((t) => <StickerTile key={t} type={t} lang={lang} onPick={() => onSticker(t)} />)}
          </div>
          {emojis.length > 0 && (
            <>
              <p className="mb-2 mt-6 text-[13px] font-semibold text-white/70">Emojis</p>
              <div className="grid grid-cols-6 gap-1 sm:grid-cols-7">
                {emojis.map((e) => (
                  <button key={e} type="button" onClick={() => onEmoji(e)} className="grid aspect-square place-items-center rounded-lg text-[34px] leading-none transition-transform hover:bg-white/5 active:scale-90">{e}</button>
                ))}
              </div>
            </>
          )}
          {!types.length && !emojis.length && !showPhoto && <p className="mt-10 text-center text-[14px] text-white/60">No hay stickers con «{q}».</p>}
        </div>
      </div>
    </div>
  );
}


const inputCls = "h-11 w-full rounded-xl bg-white/12 px-3.5 text-[16px] text-white outline-none placeholder:text-white/45 focus:bg-white/16";
const SLIDER_EMOJIS = ["😍", "😂", "🔥", "😮", "😢", "👏", "💯", "❤️"];

export function StickerEditor({ draft, onChange, onDone, onCancel, stageW, assets }: {
  draft: StickerEl | PhotoEl;
  onChange: (d: StickerEl | PhotoEl) => void;
  onDone: () => void;
  onCancel: () => void;
  stageW: number;
  assets: Assets;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const { w: cw, h: ch } = storyPixels(stageW, dpr);
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const ctx = c.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.setTransform(cw / W, 0, 0, cw / W, 0, 0);
    const { w, h } = elementSize(draft, assets);
    const s = Math.min(1, (W * 0.84) / w, (H * 0.36) / h);
    drawElement(ctx, { ...draft, x: W / 2, y: H * 0.27, scale: s, rotation: 0 }, assets);
  });

  const isPhoto = draft.kind === "photo";
  const d = draft.kind === "sticker" ? draft.data : null;
  const setData = (p: Partial<NonNullable<typeof d>>) => draft.kind === "sticker" && onChange({ ...draft, data: { ...draft.data, ...p } });
  const opts = d?.options ?? [];
  const setOpt = (i: number, v: string) => setData({ options: opts.map((o, k) => (k === i ? v : o)) });
  const countdown = draft.kind === "sticker" && draft.type === "countdown" ? new Date(draft.data.at ?? Date.now()) : null;
  const cdTime = countdown ? new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(countdown) : "";

  return (
    <div className="absolute inset-0 z-40" onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }}>
      <div className="absolute inset-0 bg-black/70" />
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-3 pt-3">
        <button type="button" onClick={onCancel} aria-label="Cancelar" className="grid h-11 w-11 place-items-center text-white"><GlyphX /></button>
        <DoneButton onClick={onDone} />
      </div>
      <form className="absolute inset-x-0 bottom-0 flex max-h-[52%] flex-col gap-2.5 overflow-y-auto px-4 pb-4 pt-2" onSubmit={(e) => { e.preventDefault(); onDone(); }}>
        {isPhoto && (
          <input autoFocus className={inputCls} placeholder="Escribe un pie de foto" value={draft.caption ?? ""} maxLength={40}
            onChange={(e) => onChange({ ...draft, caption: e.target.value })} />
        )}
        {draft.kind === "sticker" && (() => {
          switch (draft.type) {
            case "mention": return <input autoFocus className={inputCls} placeholder="@usuario" value={d?.text ?? ""} onChange={(e) => setData({ text: e.target.value.replace(/\s/g, "") })} />;
            case "hashtag": return <input autoFocus className={inputCls} placeholder="#hashtag" value={d?.text ?? ""} onChange={(e) => setData({ text: e.target.value.replace(/\s/g, "") })} />;
            case "location": return <input autoFocus className={inputCls} placeholder="Ubicación" value={d?.text ?? ""} onChange={(e) => setData({ text: e.target.value })} />;
            case "link": return <input autoFocus className={inputCls} placeholder="URL o texto del enlace" value={d?.text ?? ""} onChange={(e) => setData({ text: e.target.value })} inputMode="url" />;
            case "temperature": return <input autoFocus className={inputCls} placeholder="Grados" value={d?.text ?? ""} inputMode="numeric" onChange={(e) => setData({ text: e.target.value.replace(/[^\d,.-]/g, "").slice(0, 4) })} />;
            case "question": case "addyours":
              return <input autoFocus className={inputCls} placeholder={draft.type === "question" ? "Hazme una pregunta" : "Escribe una propuesta"} value={d?.text ?? ""} maxLength={90} onChange={(e) => setData({ text: e.target.value })} />;
            case "slider":
              return (
                <>
                  <input autoFocus className={inputCls} placeholder="Haz una pregunta…" value={d?.text ?? ""} maxLength={90} onChange={(e) => setData({ text: e.target.value })} />
                  <div className="flex gap-1.5">
                    {SLIDER_EMOJIS.map((em) => (
                      <button key={em} type="button" onClick={() => setData({ emoji: em })}
                        className={cx("grid h-11 flex-1 place-items-center rounded-xl text-[24px]", d?.emoji === em ? "bg-white/25" : "bg-white/8")}>{em}</button>
                    ))}
                  </div>
                  <input type="range" min={0} max={100} value={Math.round((d?.value ?? 0.6) * 100)} onChange={(e) => setData({ value: Number(e.target.value) / 100 })} aria-label="Posición del deslizador" className="w-full accent-white" />
                </>
              );
            case "poll": case "quiz":
              return (
                <>
                  <input autoFocus className={inputCls} placeholder={draft.type === "poll" ? "Haz una pregunta… (opcional)" : "Haz una pregunta…"} value={d?.text ?? ""} maxLength={90} onChange={(e) => setData({ text: e.target.value })} />
                  {opts.map((o, i) => (
                    <div key={i} className="flex gap-2">
                      <input className={inputCls} placeholder={draft.type === "poll" ? `Opción ${i + 1}` : `Opción ${String.fromCharCode(65 + i)}`} value={o} maxLength={28} onChange={(e) => setOpt(i, e.target.value)} />
                      {opts.length > 2 && (
                        <button type="button" aria-label="Quitar opción" onClick={() => setData({ options: opts.filter((_, k) => k !== i) })} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/8 text-white"><GlyphX size={18} /></button>
                      )}
                    </div>
                  ))}
                  {opts.length < 4 && (
                    <button type="button" onClick={() => setData({ options: [...opts, ""] })} className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/30 text-[14px] font-semibold text-white/85">
                      <GlyphPlus size={16} />Añadir opción
                    </button>
                  )}
                </>
              );
            case "countdown":
              return (
                <>
                  <input autoFocus className={inputCls} placeholder="Nombre de la cuenta atrás" value={d?.text ?? ""} maxLength={40} onChange={(e) => setData({ text: e.target.value })} />
                  <div className="flex gap-2">
                    <DateField className="flex-1" value={madridDay(countdown!)} today={madridDay(new Date())} min={madridDay(new Date())}
                      onChange={(v) => setData({ at: madridToIso(v, cdTime) })} />
                    <TimeField className="w-32" value={cdTime} onChange={(t) => setData({ at: madridToIso(madridDay(countdown!), t) })} />
                  </div>
                </>
              );
            default: return null;
          }
        })()}
        <button type="submit" className="hidden" />
      </form>
    </div>
  );
}

export function newSticker(type: StickerType, lang: "es" | "en"): StickerEl {
  return { id: newId(), kind: "sticker", type, variant: 0, data: { ...defaultData(type), lang }, x: W / 2, y: H / 2, scale: 1, rotation: 0 };
}
