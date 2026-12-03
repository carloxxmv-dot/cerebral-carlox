import { IG_GRADIENT } from "./colors";
import { cssFont, EMOJI_FAMILY, fontById, STICKER_BOLD, STICKER_FAMILY } from "./fonts";
import { devScale, hGradient, roundRect, setTracking, wrapLines, type Ctx } from "./paint";
import type { StickerData, StickerEl, StickerType } from "./types";


export const VARIANTS: Record<StickerType, number> = {
  mention: 4, hashtag: 4, location: 4, link: 3,
  time: 4, day: 5, date: 3, temperature: 3,
  poll: 4, quiz: 4, question: 4, slider: 4, countdown: 4, addyours: 3,
};

export const STICKER_LABEL: Record<StickerType, string> = {
  location: "UBICACIÓN", mention: "MENCIÓN", hashtag: "#HASHTAG", link: "ENLACE",
  time: "HORA", day: "DÍA", date: "FECHA", temperature: "TEMPERATURA",
  poll: "ENCUESTA", quiz: "PRUEBA", question: "PREGUNTAS", slider: "DESLIZADOR", countdown: "CUENTA ATRÁS", addyours: "AÑADE EL TUYO",
};

export function defaultData(type: StickerType): StickerData {
  const now = new Date().toISOString();
  switch (type) {
    case "mention": return { text: "usuario" };
    case "hashtag": return { text: "hashtag" };
    case "location": return { text: "Madrid" };
    case "link": return { text: "tusitio.example" };
    case "time": return { when: now };
    case "day": return { when: now, lang: "es" };
    case "date": return { when: now, lang: "es" };
    case "temperature": return { text: "21" };
    case "poll": return { text: "", options: ["Sí", "No"] };
    case "quiz": return { text: "", options: ["", "", ""], correct: 0 };
    case "question": return { text: "Hazme una pregunta" };
    case "slider": return { text: "", emoji: "😍", value: 0.62 };
    case "countdown": return { text: "", at: new Date(Date.now() + 3 * 864e5).toISOString(), when: now };
    case "addyours": return { text: "Enseña tu último tatuaje" };
  }
}

const DAYS: Record<"es" | "en", string[]> = {
  es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
  en: ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"],
};
const MONTHS: Record<"es" | "en", string[]> = {
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"],
  en: ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
};
const madrid = (iso: string | undefined) => {
  const d = iso ? new Date(iso) : new Date();
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", weekday: "short", year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { wd, y: Number(p.year), m: Number(p.month) - 1, d: Number(p.day), hh: p.hour, mm: p.minute };
};

const bold = (px: number) => `800 ${px}px ${STICKER_BOLD}`;
const sans = (px: number, w = 600) => `${w} ${px}px ${STICKER_FAMILY}`;


interface Card { w: number; h: number }
const CARD_W = 720;

export function stickerSize(ctx: Ctx, el: StickerEl): Card {
  const d = el.data;
  switch (el.type) {
    case "mention": case "hashtag": case "location": case "link": {
      ctx.font = bold(64); setTracking(ctx, 0);
      const w = ctx.measureText(chipText(el)).width;
      const icon = el.type === "location" || el.type === "link" ? 84 : 0;
      return { w: w + icon + 72, h: 112 };
    }
    case "time":
      if (el.variant === 1) return { w: 300, h: 300 };
      return { w: el.variant === 0 ? 440 : 470, h: el.variant === 0 ? 190 : 200 };
    case "day": {
      const t = dayText(el);
      ctx.font = dayFont(el.variant); setTracking(ctx, el.variant === 3 ? 0 : 4);
      const w = ctx.measureText(t).width;
      return { w: w + (el.variant === 2 ? 110 : 40), h: el.variant === 2 ? 170 : 190 };
    }
    case "date":
      if (el.variant === 1) return { w: 300, h: 320 };
      ctx.font = bold(76); setTracking(ctx, 2);
      return { w: ctx.measureText(dateText(el)).width + (el.variant === 2 ? 110 : 40), h: el.variant === 2 ? 150 : 130 };
    case "temperature":
      ctx.font = bold(130);
      return { w: ctx.measureText(`${d.text ?? ""}°C`).width + (el.variant === 2 ? 180 : el.variant === 1 ? 110 : 40), h: el.variant === 1 ? 210 : 190 };
    case "poll": return { w: CARD_W, h: pollHeight(ctx, el) };
    case "quiz": return { w: CARD_W, h: quizHeight(ctx, el) };
    case "question": return { w: CARD_W, h: questionHeight(ctx, el) };
    case "slider": return { w: CARD_W, h: sliderHeight(ctx, el) };
    case "countdown": return { w: CARD_W, h: 360 };
    case "addyours": return { w: CARD_W, h: addYoursHeight(ctx, el) };
  }
}


export function drawSticker(ctx: Ctx, el: StickerEl) {
  const { w, h } = stickerSize(ctx, el);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  switch (el.type) {
    case "mention": case "hashtag": case "location": case "link": drawChip(ctx, el, w, h); break;
    case "time": drawTime(ctx, el, w, h); break;
    case "day": drawDay(ctx, el, w, h); break;
    case "date": drawDate(ctx, el, w, h); break;
    case "temperature": drawTemperature(ctx, el, w, h); break;
    case "poll": drawPoll(ctx, el, w, h); break;
    case "quiz": drawQuiz(ctx, el, w, h); break;
    case "question": drawQuestion(ctx, el, w, h); break;
    case "slider": drawSlider(ctx, el, w, h); break;
    case "countdown": drawCountdown(ctx, el, w, h); break;
    case "addyours": drawAddYours(ctx, el, w, h); break;
  }
  ctx.restore();
}

function shadow(ctx: Ctx, blur: number, alpha = 0.25, dy = 0) {
  const s = devScale(ctx);
  ctx.shadowColor = `rgba(0,0,0,${alpha})`;
  ctx.shadowBlur = blur * s;
  ctx.shadowOffsetY = dy * s;
}
const noShadow = (ctx: Ctx) => { ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; };


function chipText(el: StickerEl): string {
  const t = (el.data.text ?? "").trim();
  if (el.type === "mention") return "@" + (t.replace(/^@/, "") || "usuario").toUpperCase();
  if (el.type === "hashtag") return "#" + (t.replace(/^#/, "").replace(/\s+/g, "") || "hashtag").toUpperCase();
  if (el.type === "link") return (t.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "") || "enlace").toUpperCase();
  return (t || "Ubicación").toUpperCase();
}

function pinIcon(ctx: Ctx, cx: number, cy: number, s: number, fill: string | CanvasGradient) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.62);
  ctx.bezierCurveTo(-s * 0.55, s * 0.05, -s * 0.5, -s * 0.55, 0, -s * 0.55);
  ctx.bezierCurveTo(s * 0.5, -s * 0.55, s * 0.55, s * 0.05, 0, s * 0.62);
  ctx.fill();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function linkIcon(ctx: Ctx, cx: number, cy: number, s: number, color: string | CanvasGradient) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.13;
  roundRect(ctx, -s * 0.62, -s * 0.2, s * 0.62, s * 0.4, s * 0.2); ctx.stroke();
  roundRect(ctx, 0, -s * 0.2, s * 0.62, s * 0.4, s * 0.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.2, 0); ctx.lineTo(s * 0.2, 0); ctx.stroke();
  ctx.restore();
}

function drawChip(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const text = chipText(el);
  const hasIcon = el.type === "location" || el.type === "link";
  const v = el.variant % VARIANTS[el.type];
  const r = el.type === "link" ? h / 2 : 26;
  const x0 = -w / 2, tx = hasIcon ? x0 + 36 + 84 : x0 + 36;
  const grad = hGradient(ctx, x0 + 30, -x0 - 30, el.type === "link" ? ["#4F7CFF", "#9B6BFF"] : IG_GRADIENT.slice(1));
  ctx.font = bold(64);
  setTracking(ctx, 0);
  ctx.textAlign = "left";
  let ink: string | CanvasGradient;
  if (v === 0) {
    shadow(ctx, 18, 0.18, 4);
    ctx.fillStyle = "#FFFFFF"; roundRect(ctx, -w / 2, -h / 2, w, h, r); ctx.fill();
    noShadow(ctx);
    ink = el.type === "link" ? "#2F6BFF" : grad;
  } else if (v === 1) {
    ctx.fillStyle = grad; roundRect(ctx, -w / 2, -h / 2, w, h, r); ctx.fill();
    ink = "#FFFFFF";
  } else if (v === 2) {
    ctx.fillStyle = "rgba(0,0,0,0.55)"; roundRect(ctx, -w / 2, -h / 2, w, h, r); ctx.fill();
    ink = "#FFFFFF";
  } else {
    shadow(ctx, 14, 0.35, 2);
    ink = "#FFFFFF";
  }
  if (el.type === "location") pinIcon(ctx, x0 + 36 + 30, 0, 60, ink);
  if (el.type === "link") linkIcon(ctx, x0 + 36 + 34, 0, 56, ink);
  ctx.fillStyle = ink;
  ctx.fillText(text, tx, 4);
}


function drawTime(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const t = madrid(el.data.when);
  const label = `${t.hh}:${t.mm}`;
  const v = el.variant % VARIANTS.time;
  if (v === 0) {
    shadow(ctx, 20, 0.2, 4);
    ctx.fillStyle = "#FFFFFF"; roundRect(ctx, -w / 2, -h / 2, w, h, 40); ctx.fill();
    noShadow(ctx);
    ctx.fillStyle = "#000000"; ctx.font = sans(150, 700); setTracking(ctx, -2);
    ctx.fillText(label, 0, 8);
  } else if (v === 1) {
    const R = w / 2;
    shadow(ctx, 20, 0.25, 4);
    ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    noShadow(ctx);
    ctx.strokeStyle = "#000"; ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.lineWidth = i % 3 ? 5 : 9;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * R * (i % 3 ? 0.84 : 0.78), -Math.cos(a) * R * (i % 3 ? 0.84 : 0.78));
      ctx.lineTo(Math.sin(a) * R * 0.9, -Math.cos(a) * R * 0.9);
      ctx.stroke();
    }
    const hh = Number(t.hh) % 12, mm = Number(t.mm);
    const hand = (a: number, len: number, lw: number) => { ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * len, -Math.cos(a) * len); ctx.stroke(); };
    hand(((hh + mm / 60) * Math.PI) / 6, R * 0.48, 14);
    hand((mm * Math.PI) / 30, R * 0.7, 9);
    ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
  } else if (v === 2) {
    const s = devScale(ctx);
    ctx.font = `700 170px ${fontById("typewriter").family}`;
    setTracking(ctx, 4);
    ctx.shadowColor = "#FF2EA6"; ctx.shadowBlur = 40 * s;
    ctx.fillStyle = "#FFD3F0";
    ctx.fillText(label, 0, 6); ctx.fillText(label, 0, 6);
  } else {
    ctx.font = sans(170, 700); setTracking(ctx, -2);
    ctx.lineWidth = 8; ctx.strokeStyle = "#FFFFFF"; ctx.lineJoin = "round";
    ctx.strokeText(label, 0, 8);
  }
}


function dayText(el: StickerEl): string {
  const lang = el.data.lang ?? "es";
  const t = DAYS[lang][madrid(el.data.when).wd];
  return el.variant % VARIANTS.day === 3 ? t.charAt(0).toUpperCase() + t.slice(1) : t.toUpperCase();
}
function dayFont(v: number): string {
  switch (v % VARIANTS.day) {
    case 1: return cssFont(fontById("strong"), 120);
    case 3: return `400 150px ${fontById("signature").family}`;
    case 4: return `400 120px ${fontById("bubble").family}`;
    default: return bold(118);
  }
}
const RAINBOW = ["#ED4956", "#FD8D32", "#FDCB5C", "#70C050", "#3897F0", "#A307BA"];

function drawDay(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const v = el.variant % VARIANTS.day;
  const text = dayText(el);
  ctx.font = dayFont(v);
  setTracking(ctx, v === 3 ? 0 : 4);
  if (v === 0) {
    shadow(ctx, 16, 0.35, 3);
    ctx.fillStyle = "#FFFFFF"; ctx.fillText(text, 0, 6);
  } else if (v === 1) {
    ctx.lineJoin = "round"; ctx.lineWidth = 16; ctx.strokeStyle = "#FFFFFF";
    ctx.strokeText(text, 0, 6);
    ctx.fillStyle = hGradient(ctx, -w / 2, w / 2, IG_GRADIENT.slice(1)); ctx.fillText(text, 0, 6);
  } else if (v === 2) {
    shadow(ctx, 18, 0.2, 4);
    ctx.fillStyle = "#FFFFFF"; roundRect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
    noShadow(ctx);
    ctx.fillStyle = "#000000"; ctx.fillText(text, 0, 6);
  } else if (v === 3) {
    const s = devScale(ctx);
    ctx.shadowColor = "#FFE135"; ctx.shadowBlur = 30 * s;
    ctx.fillStyle = "#FFFFFF"; ctx.fillText(text, 0, 0);
  } else {
    ctx.textAlign = "left";
    const chars = Array.from(text);
    let x = -ctx.measureText(text).width / 2;
    chars.forEach((ch, i) => {
      ctx.lineJoin = "round"; ctx.lineWidth = 14; ctx.strokeStyle = "#FFFFFF"; ctx.strokeText(ch, x, 8);
      ctx.fillStyle = RAINBOW[i % RAINBOW.length]; ctx.fillText(ch, x, 8);
      x += ctx.measureText(ch).width + 4;
    });
  }
}


function dateText(el: StickerEl): string {
  const t = madrid(el.data.when), lang = el.data.lang ?? "es";
  return lang === "en" ? `${MONTHS.en[t.m].toUpperCase()} ${t.d}, ${t.y}` : `${t.d} ${MONTHS.es[t.m].toUpperCase()} ${t.y}`;
}

function drawDate(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const v = el.variant % VARIANTS.date, t = madrid(el.data.when), lang = el.data.lang ?? "es";
  if (v === 1) {
    shadow(ctx, 20, 0.25, 4);
    ctx.fillStyle = "#FFFFFF"; roundRect(ctx, -w / 2, -h / 2, w, h, 44); ctx.fill();
    noShadow(ctx);
    ctx.save(); roundRect(ctx, -w / 2, -h / 2, w, h, 44); ctx.clip();
    ctx.fillStyle = "#ED4956"; ctx.fillRect(-w / 2, -h / 2, w, 92); ctx.restore();
    ctx.fillStyle = "#FFFFFF"; ctx.font = bold(52); setTracking(ctx, 4);
    ctx.fillText(MONTHS[lang][t.m].toUpperCase(), 0, -h / 2 + 48);
    ctx.fillStyle = "#111111"; ctx.font = sans(170, 700); setTracking(ctx, -4);
    ctx.fillText(String(t.d), 0, 56);
    return;
  }
  ctx.font = bold(76); setTracking(ctx, 2);
  const text = dateText(el);
  if (v === 2) {
    shadow(ctx, 18, 0.2, 4);
    ctx.fillStyle = "#FFFFFF"; roundRect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
    noShadow(ctx); ctx.fillStyle = "#000"; ctx.fillText(text, 0, 5);
  } else {
    shadow(ctx, 14, 0.35, 2);
    ctx.fillStyle = "#FFFFFF"; ctx.fillText(text, 0, 5);
    ctx.fillRect(-w / 2 + 20, -h / 2 + 4, w - 40, 6);
    ctx.fillRect(-w / 2 + 20, h / 2 - 10, w - 40, 6);
  }
}


function drawTemperature(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const v = el.variant % VARIANTS.temperature;
  const text = `${(el.data.text ?? "").trim() || "0"}°C`;
  ctx.font = bold(130);
  if (v === 1) {
    shadow(ctx, 18, 0.2, 4);
    ctx.fillStyle = "#FFFFFF"; roundRect(ctx, -w / 2, -h / 2, w, h, 50); ctx.fill();
    noShadow(ctx); ctx.fillStyle = "#000"; ctx.fillText(text, 0, 8);
  } else if (v === 2) {
    ctx.font = `120px ${EMOJI_FAMILY}`; ctx.fillText("☀️", -w / 2 + 80, 4);
    ctx.font = bold(130); shadow(ctx, 14, 0.35, 2); ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "left";
    ctx.fillText(text, -w / 2 + 160, 8);
  } else {
    shadow(ctx, 14, 0.35, 2); ctx.fillStyle = "#FFFFFF"; ctx.fillText(text, 0, 8);
  }
}


const CARD_SCHEMES: [string, string, string, string][] = [
  ["#FFFFFF", "#000000", "#EFEFEF", "#000000"],
  ["#262626", "#FFFFFF", "#3A3A3A", "#FFFFFF"],
  ["#3897F0", "#FFFFFF", "rgba(255,255,255,0.22)", "#FFFFFF"],
  ["#ED4956", "#FFFFFF", "rgba(255,255,255,0.22)", "#FFFFFF"],
];
const PAD = 44;
const Q_FONT = 54, Q_LH = 64, OPT_H = 104, OPT_GAP = 18;

function questionLines(ctx: Ctx, text: string, maxW = CARD_W - PAD * 2) {
  ctx.font = sans(Q_FONT, 700); setTracking(ctx, 0);
  return text.trim() ? wrapLines(ctx, text.trim(), maxW) : [];
}

function cardBase(ctx: Ctx, w: number, h: number, fill: string | CanvasGradient) {
  shadow(ctx, 30, 0.2, 6);
  ctx.fillStyle = fill; roundRect(ctx, -w / 2, -h / 2, w, h, 44); ctx.fill();
  noShadow(ctx);
}

function drawLines(ctx: Ctx, lines: { t: string }[], y: number, color: string) {
  ctx.font = sans(Q_FONT, 700); ctx.fillStyle = color; setTracking(ctx, 0);
  lines.forEach((l, i) => ctx.fillText(l.t, 0, y + Q_LH * i + Q_LH / 2));
}

function pollHeight(ctx: Ctx, el: StickerEl) {
  const q = questionLines(ctx, el.data.text ?? "").length;
  const n = Math.max(2, el.data.options?.length ?? 2);
  return PAD + (q ? q * Q_LH + 28 : 0) + n * OPT_H + (n - 1) * OPT_GAP + PAD;
}
function drawPoll(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const [card, ink, inner, innerInk] = CARD_SCHEMES[el.variant % CARD_SCHEMES.length];
  cardBase(ctx, w, h, card);
  const lines = questionLines(ctx, el.data.text ?? "");
  let y = -h / 2 + PAD;
  if (lines.length) { drawLines(ctx, lines, y, ink); y += lines.length * Q_LH + 28; }
  const opts = el.data.options?.length ? el.data.options : ["Sí", "No"];
  ctx.font = sans(50, 600);
  opts.forEach((o, i) => {
    ctx.fillStyle = inner; roundRect(ctx, -w / 2 + PAD, y, w - PAD * 2, OPT_H, OPT_H / 2); ctx.fill();
    ctx.fillStyle = innerInk; ctx.fillText(fit(ctx, o || `Opción ${i + 1}`, w - PAD * 2 - 60), 0, y + OPT_H / 2 + 2);
    y += OPT_H + OPT_GAP;
  });
}

function quizHeight(ctx: Ctx, el: StickerEl) {
  const q = questionLines(ctx, el.data.text || "Haz una pregunta…", CARD_W - PAD * 2).length;
  const n = Math.max(2, el.data.options?.length ?? 3);
  return 150 + q * Q_LH + 40 + n * OPT_H + (n - 1) * OPT_GAP + PAD;
}
const QUIZ_HEADS: [string, string][] = [["#8A3AB9", "#E95950"], ["#2AC3D7", "#2E62E0"], ["#F9A33B", "#D7305F"], ["#55D16F", "#1B9E8A"]];
function drawQuiz(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const head = QUIZ_HEADS[el.variant % QUIZ_HEADS.length];
  const lines = questionLines(ctx, el.data.text || "Haz una pregunta…", w - PAD * 2);
  const headH = 110 + lines.length * Q_LH;
  cardBase(ctx, w, h, "#FFFFFF");
  ctx.save(); roundRect(ctx, -w / 2, -h / 2, w, h, 44); ctx.clip();
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, head[0]); g.addColorStop(1, head[1]);
  ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, headH); ctx.restore();
  drawLines(ctx, lines, -h / 2 + 56, "#FFFFFF");
  let y = -h / 2 + headH + 40;
  const opts = el.data.options?.length ? el.data.options : ["", "", ""];
  opts.forEach((o, i) => {
    ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = "#DBDBDB"; ctx.lineWidth = 4;
    roundRect(ctx, -w / 2 + PAD, y, w - PAD * 2, OPT_H, OPT_H / 2); ctx.fill(); ctx.stroke();
    const cx = -w / 2 + PAD + OPT_H / 2;
    ctx.strokeStyle = "#C7C7C7"; ctx.beginPath(); ctx.arc(cx, y + OPT_H / 2, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#8E8E8E"; ctx.font = sans(34, 700); ctx.fillText(String.fromCharCode(65 + i), cx, y + OPT_H / 2 + 1);
    ctx.textAlign = "left"; ctx.font = sans(46, 600); ctx.fillStyle = o ? "#000" : "#B2B2B2";
    ctx.fillText(fit(ctx, o || `Opción ${String.fromCharCode(65 + i)}`, w - PAD * 2 - OPT_H - 40), cx + 52, y + OPT_H / 2 + 2);
    ctx.textAlign = "center";
    y += OPT_H + OPT_GAP;
  });
}

function questionHeight(ctx: Ctx, el: StickerEl) {
  return 64 + questionLines(ctx, el.data.text || "Hazme una pregunta").length * Q_LH + 40 + 120 + PAD;
}
function drawQuestion(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const head = [["#FFFFFF", "#000"], ["#ED4956", "#FFF"], ["#3897F0", "#FFF"], ["#262626", "#FFF"]][el.variant % 4];
  const lines = questionLines(ctx, el.data.text || "Hazme una pregunta");
  const headH = 64 + lines.length * Q_LH + 40;
  cardBase(ctx, w, h, head[0]);
  if (el.variant % 4) { ctx.save(); roundRect(ctx, -w / 2, -h / 2, w, h, 44); ctx.clip(); ctx.fillStyle = "#FFFFFF"; ctx.fillRect(-w / 2, -h / 2 + headH, w, h); ctx.restore(); }
  drawLines(ctx, lines, -h / 2 + 64, head[1]);
  const y = -h / 2 + headH;
  ctx.fillStyle = "#EFEFEF"; roundRect(ctx, -w / 2 + PAD, y, w - PAD * 2, 120, 28); ctx.fill();
  ctx.fillStyle = "#8E8E8E"; ctx.font = sans(44, 500); ctx.fillText("Escribe algo…", 0, y + 62);
}

function sliderHeight(ctx: Ctx, el: StickerEl) {
  const q = questionLines(ctx, el.data.text ?? "").length;
  return PAD + (q ? q * Q_LH + 36 : 10) + 130 + PAD - 10;
}
function drawSlider(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const [card, ink] = CARD_SCHEMES[el.variant % CARD_SCHEMES.length];
  cardBase(ctx, w, h, card);
  const lines = questionLines(ctx, el.data.text ?? "");
  let y = -h / 2 + PAD;
  if (lines.length) { drawLines(ctx, lines, y, ink); y += lines.length * Q_LH + 36; } else y += 10;
  const cy = y + 62, x0 = -w / 2 + PAD + 30, x1 = w / 2 - PAD - 30;
  const v = Math.max(0, Math.min(1, el.data.value ?? 0.6)), xv = x0 + (x1 - x0) * v;
  ctx.lineCap = "round"; ctx.lineWidth = 22;
  ctx.strokeStyle = el.variant % CARD_SCHEMES.length === 0 ? "#DBDBDB" : "rgba(255,255,255,0.3)";
  ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke();
  ctx.strokeStyle = hGradient(ctx, x0, x1, ["#FFB13D", "#FF3E6C", "#B13DFF"]);
  ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(xv, cy); ctx.stroke();
  ctx.font = `110px ${EMOJI_FAMILY}`;
  ctx.fillText(el.data.emoji || "😍", xv, cy + 6);
}

function drawCountdown(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const heads: [string, string][] = [["#8A3AB9", "#E95950"], ["#262626", "#000000"], ["#F9A33B", "#D7305F"], ["#2AC3D7", "#2E62E0"]];
  const hd = heads[el.variant % heads.length];
  const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, hd[0]); g.addColorStop(1, hd[1]);
  cardBase(ctx, w, h, g);
  ctx.fillStyle = "#FFFFFF"; ctx.font = sans(56, 700);
  ctx.fillText(fit(ctx, (el.data.text || "Cuenta atrás").toUpperCase(), w - PAD * 2), 0, -h / 2 + 74);
  const ms = Math.max(0, Date.parse(el.data.at ?? "") - Date.parse(el.data.when ?? new Date().toISOString())) || 0;
  const parts = [Math.floor(ms / 864e5), Math.floor(ms / 36e5) % 24, Math.floor(ms / 6e4) % 60];
  const labels = ["días", "horas", "minutos"];
  const bw = 170, gap = 34, total = bw * 3 + gap * 2;
  parts.forEach((p, i) => {
    const x = -total / 2 + i * (bw + gap);
    ctx.fillStyle = "rgba(255,255,255,0.2)"; roundRect(ctx, x, -h / 2 + 140, bw, 140, 26); ctx.fill();
    ctx.fillStyle = "#FFFFFF"; ctx.font = sans(96, 700); ctx.fillText(String(p).padStart(2, "0"), x + bw / 2, -h / 2 + 214);
    ctx.font = sans(30, 600); ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillText(labels[i], x + bw / 2, -h / 2 + 316);
  });
}

function addYoursHeight(ctx: Ctx, el: StickerEl) {
  return 90 + questionLines(ctx, el.data.text || "Añade el tuyo").length * Q_LH + 60 + 110 + PAD;
}
function drawAddYours(ctx: Ctx, el: StickerEl, w: number, h: number) {
  const [card, ink, inner, innerInk] = CARD_SCHEMES[el.variant % 3];
  cardBase(ctx, w, h, card);
  ctx.font = sans(34, 700); ctx.fillStyle = el.variant % 3 === 0 ? "#8E8E8E" : "rgba(255,255,255,0.75)";
  ctx.fillText("AÑADE EL TUYO", 0, -h / 2 + 58);
  const lines = questionLines(ctx, el.data.text || "Añade el tuyo");
  drawLines(ctx, lines, -h / 2 + 96, ink);
  const y = -h / 2 + 96 + lines.length * Q_LH + 40;
  ctx.fillStyle = inner; roundRect(ctx, -w / 2 + PAD + 60, y, w - PAD * 2 - 120, 100, 50); ctx.fill();
  ctx.fillStyle = innerInk; ctx.font = sans(44, 600);
  ctx.fillText("📷  Añade el tuyo", 0, y + 52);
}

function fit(ctx: Ctx, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t + "…";
}
