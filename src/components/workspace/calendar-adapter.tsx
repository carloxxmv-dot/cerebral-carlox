import {
  Instagram,
  Youtube,
  Facebook,
  Linkedin,
  Music2,
  Globe,
} from "lucide-react";
import { getWorkspace } from "@/lib/local/store";
import { dateKey, type Network, type Post } from "@/lib/local/model";
import type { Signal } from "@/components/bc";
export const businessColor = (id: string) =>
  getWorkspace().brands.find((b) => b.id === id)?.color ?? "var(--text-muted)";
export const madridDay = (d: string | Date) =>
  typeof d === "string" ? d.slice(0, 10) : dateKey(d);
export const madridHour = (d: string) => Number(d.slice(11, 13));
export const madridParts = (d: Date) => {
  const w = getWorkspace(),
    zone =
      w.brands.find((b) => b.id === w.selectedBrandId)?.timezone ??
      Intl.DateTimeFormat().resolvedOptions().timeZone;
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const p = (key: string) => parts.find((x) => x.type === key)?.value ?? "00";
  return {
    date: `${p("year")}-${p("month")}-${p("day")}`,
    minutes: Number(p("hour")) * 60 + Number(p("minute")),
  };
};
export const today = () => madridParts(new Date()).date;
export const weekdayIndex = (d: string) =>
  (new Date(`${d}T12:00:00`).getDay() + 6) % 7;
export const fmtTime = (s: string) => s.slice(11, 16);
export const fmtDateTime = (s: string) => `${s.slice(0, 10)} · ${fmtTime(s)}`;
export const compact = (n: number | null) =>
  n === null ? "Sin datos" : n.toLocaleString("es");
export const FORMAT_LABEL: Record<Post["format"], string> = {
  post: "Post",
  reel: "Reel",
  story: "Historia",
  carousel: "Carrusel",
  video: "Vídeo",
  pin: "Pin",
};
export const STATUS_META: Record<
  Post["status"],
  { label: string; signal: Signal }
> = {
  draft: { label: "Borrador", signal: "neutral" },
  planned: { label: "Planificado local", signal: "blue" },
  manualPublished: { label: "Publicado manual", signal: "lime" },
};
export interface CalendarEntry {
  key: string;
  source: "post" | "network";
  postId: string | null;
  businessCode: string;
  networks: Network[];
  format: Post["format"];
  status: Post["status"];
  at: string;
  caption: string;
  thumbUrl: string | null;
  permalink: string | null;
  accountLabel: string | null;
  error: string | null;
  metrics?: { reach: number | null; interactions: number | null } | null;
}
export interface BestTimes {
  grid: number[][];
  top: { day: number; hour: number; score: number }[];
}
export function NetworkIcon({
  network,
  size = 16,
}: {
  network: Network;
  size?: number;
}) {
  const Icon =
    network === "instagram"
      ? Instagram
      : network === "youtube"
        ? Youtube
        : network === "facebook"
          ? Facebook
          : network === "linkedin"
            ? Linkedin
            : network === "tiktok"
              ? Music2
              : Globe;
  return <Icon size={size} aria-label={network} />;
}
export function calendarEntry(p: Post): CalendarEntry {
  return {
    key: p.id,
    source: "post",
    postId: p.id,
    businessCode: p.brandId,
    networks: [p.network],
    format: p.format,
    status: p.status,
    at: p.scheduledAt,
    caption: p.title,
    thumbUrl: null,
    permalink: p.publishedUrl || null,
    accountLabel: null,
    error: null,
  };
}
