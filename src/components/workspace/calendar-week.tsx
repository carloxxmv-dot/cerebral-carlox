"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Badge,
  IconImage,
  IconPlus,
  IconVideo,
  activityWash,
  cx,
} from "@/components/bc";
import {
  businessColor,
  madridParts,
  FORMAT_LABEL,
  STATUS_META,
  type BestTimes,
  type CalendarEntry,
  NetworkIcon,
  compact,
  fmtDateTime,
  fmtTime,
  madridDay,
  madridHour,
  today,
  weekdayIndex,
} from "./calendar-adapter";
import {
  NOW_FRACTION,
  clockLabel,
  coveredHourLabels,
  weekMaxHeight,
  weekScrollTop,
} from "./week-scroll";

const STATUS_COLOR: Record<string, string> = {
  neutral: "var(--text-light)",
  blue: "var(--sig-blue)",
  yellow: "var(--sig-yellow)",
  lime: "var(--sig-lime)",
  orange: "var(--sig-orange)",
  red: "var(--sig-red)",
};
export const statusColor = (s: CalendarEntry["status"]) =>
  STATUS_COLOR[STATUS_META[s].signal] ?? STATUS_COLOR.neutral;

const DAY_NAMES = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
export const dayLabel = (d: string) =>
  `${DAY_NAMES[weekdayIndex(d)]} ${Number(d.slice(8, 10))}`;

function Thumb({ entry, size }: { entry: CalendarEntry; size: number }) {
  const [broken, setBroken] = useState(false);
  const Icon =
    entry.format === "reel" || entry.format === "video" ? IconVideo : IconImage;
  return (
    <span
      className="relative inline-grid shrink-0 place-items-center overflow-hidden rounded-lg bg-bg-secondary text-text-light"
      style={{ width: size, height: size }}
    >
      <Icon size={Math.round(size * 0.45)} aria-hidden />
      {entry.thumbUrl && !broken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={entry.thumbUrl}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </span>
  );
}

export function EntryChip({
  entry,
  onOpen,
  onHover,
  showBusiness,
  dense,
}: {
  entry: CalendarEntry;
  onOpen: (e: CalendarEntry) => void;
  onHover?: (e: CalendarEntry | null, el?: HTMLElement) => void;
  showBusiness?: boolean;
  dense?: boolean;
}) {
  const color = statusColor(entry.status);
  return (
    <button
      type="button"
      onClick={(ev) => {
        ev.stopPropagation();
        onOpen(entry);
      }}
      onMouseEnter={(ev) => onHover?.(entry, ev.currentTarget)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={(ev) => onHover?.(entry, ev.currentTarget)}
      onBlur={() => onHover?.(null)}
      className={cx(
        "group/chip relative flex w-full min-w-0 items-start gap-2 overflow-hidden rounded-[10px] border border-border bg-bg-tertiary text-left transition-colors hover:border-border-dark",
        dense ? "p-1.5" : "p-2",
        entry.source === "network" && "bg-bg-primary",
      )}
    >
      <span
        className="absolute inset-y-0 left-0 w-[3px]"
        style={{ background: color }}
        aria-hidden
      />
      {!dense && (
        <span className="hidden xl:inline-grid">
          <Thumb key={entry.thumbUrl} entry={entry} size={36} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1">
          {entry.networks.map((n) => (
            <NetworkIcon key={n} network={n} size={13} />
          ))}
          {showBusiness && (
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: businessColor(entry.businessCode) }}
            />
          )}
          <span className="ml-auto font-mono text-[11px] font-medium tabular-nums text-text-secondary">
            {fmtTime(entry.at)}
          </span>
        </span>
        <span
          className={cx(
            "mt-0.5 break-words text-[11px] leading-snug text-text-muted [overflow-wrap:anywhere]",
            dense ? "line-clamp-1" : "line-clamp-2",
          )}
        >
          {entry.caption || (
            <span className="text-text-light">
              {FORMAT_LABEL[entry.format]} sin texto
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

export function HoverCard({
  entry,
  anchor,
}: {
  entry: CalendarEntry;
  anchor: HTMLElement;
}) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect();
    const w = 300,
      h = ref.current?.offsetHeight ?? 320;
    let left = r.right + 10;
    if (left + w > window.innerWidth - 12) left = r.left - w - 10;
    left = Math.max(12, left);
    const top = Math.min(Math.max(12, r.top - 8), window.innerHeight - h - 12);
    setPos({ left, top });
  }, [anchor, entry]);
  const meta = STATUS_META[entry.status];
  return createPortal(
    <div
      ref={ref}
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? 0 }}
      className="pointer-events-none fixed z-[55] w-[300px] overflow-hidden rounded-menu border border-border-dark bg-bg-elevated shadow-menu"
    >
      <div className="flex items-center gap-2 px-4 pt-3">
        {entry.networks.map((n) => (
          <NetworkIcon key={n} network={n} size={16} />
        ))}
        <span className="text-meta text-text-muted">
          {FORMAT_LABEL[entry.format]}
          {entry.accountLabel ? ` · ${entry.accountLabel}` : ""}
        </span>
        <span className="ml-auto">
          <Badge signal={meta.signal} dot>
            {meta.label}
          </Badge>
        </span>
      </div>
      <p className="px-4 pt-1 font-mono text-meta tabular-nums text-text-light">
        {fmtDateTime(entry.at)}
      </p>
      {entry.thumbUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={entry.thumbUrl}
          alt=""
          className="mx-4 mt-3 aspect-square w-[calc(100%-2rem)] rounded-xl object-cover"
        />
      )}
      <p className="line-clamp-5 whitespace-pre-line px-4 pt-3 text-control leading-snug text-text-secondary">
        {entry.caption || "Sin texto"}
      </p>
      {entry.error && (
        <p className="mx-4 mt-2 line-clamp-3 rounded-lg bg-[color-mix(in_srgb,var(--sig-red)_12%,transparent)] px-2.5 py-1.5 text-meta text-ink-red">
          {entry.error}
        </p>
      )}
      {entry.metrics && (
        <div className="mt-3 flex gap-4 border-t border-border px-4 py-2.5 text-meta">
          <span className="text-text-light">
            Alcance{" "}
            <span className="font-mono text-text-main">
              {compact(entry.metrics.reach)}
            </span>
          </span>
          <span className="text-text-light">
            Interacciones{" "}
            <span className="font-mono text-text-main">
              {compact(entry.metrics.interactions)}
            </span>
          </span>
        </div>
      )}
      <div className="h-3" />
    </div>,
    document.body,
  );
}

function useHover() {
  const [hover, setHover] = useState<{
    entry: CalendarEntry;
    el: HTMLElement;
  } | null>(null);
  const canHover =
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover)").matches;
  const onHover = (e: CalendarEntry | null, el?: HTMLElement) => {
    if (canHover) setHover(e && el ? { entry: e, el } : null);
  };
  return {
    hover,
    onHover,
    card: hover ? <HoverCard entry={hover.entry} anchor={hover.el} /> : null,
  };
}

function groupByDayHour(entries: CalendarEntry[]) {
  const map = new Map<string, CalendarEntry[]>();
  for (const e of entries) {
    const k = `${madridDay(e.at)}|${madridHour(e.at)}`;
    map.set(k, [...(map.get(k) ?? []), e]);
  }
  return map;
}

export function WeekView({
  days,
  entries,
  best,
  showBest,
  showBusiness,
  focusNow = 0,
  onOpen,
  onCreate,
}: {
  days: string[];
  entries: CalendarEntry[];
  best: BestTimes | null;
  showBest: boolean;
  showBusiness: boolean;
  focusNow?: number;
  onOpen: (e: CalendarEntry) => void;
  onCreate: (date: string, hour: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const aligned = useRef<string | null>(null);
  const align = useRef<() => void>(() => {});
  const cells = useMemo(() => groupByDayHour(entries), [entries]);
  const { onHover, card } = useHover();
  const topSet = useMemo(
    () => new Set((best?.top ?? []).map((t) => `${t.day}|${t.hour}`)),
    [best],
  );
  const [now, setNow] = useState(() => madridParts(new Date()));
  const [rowHeight, setRowHeight] = useState(64);
  const showNow = days.includes(now.date);
  const nowHour = Math.floor(now.minutes / 60);
  const nowTop = `${((now.minutes % 60) / 60) * 100}%`;
  const covered = showNow ? coveredHourLabels(now.minutes, rowHeight) : [];

  useEffect(() => {
    const update = () => setNow(madridParts(new Date()));
    const timer = window.setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);

  useLayoutEffect(() => {
    const box = scroller.current;
    if (box)
      box.style.maxHeight = `${weekMaxHeight({ top: box.getBoundingClientRect().top + window.scrollY, windowHeight: window.innerHeight })}px`;
  });

  useLayoutEffect(() => {
    const row = scroller.current?.querySelector<HTMLElement>(
      `[data-hour="${nowHour}"]`,
    )?.offsetHeight;
    if (row) setRowHeight(row);
  }, [nowHour, cells, days]);

  useEffect(() => {
    const onResize = () => {
      const box = scroller.current;
      if (box)
        box.style.maxHeight = `${weekMaxHeight({ top: box.getBoundingClientRect().top + window.scrollY, windowHeight: window.innerHeight })}px`;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useLayoutEffect(() => {
    const target = `${days[0]}|${focusNow}`;
    align.current = () => {
      const box = scroller.current;
      if (!box || !box.clientHeight || aligned.current === target) return;
      let mark: HTMLElement | null;
      if (showNow) mark = line.current;
      else {
        const hours = entries
          .filter((e) => days.includes(madridDay(e.at)))
          .map((e) => madridHour(e.at));
        const first = Math.min(8, ...(hours.length ? hours : [8]));
        mark = box.querySelector<HTMLElement>(`[data-hour="${first}"]`);
      }
      if (!mark) return;
      box.scrollTop = weekScrollTop({
        targetTop:
          mark.getBoundingClientRect().top -
          box.getBoundingClientRect().top +
          box.scrollTop,
        headerHeight: header.current?.offsetHeight ?? 0,
        viewportHeight: box.clientHeight,
        contentHeight: box.scrollHeight,
        fraction: showNow ? NOW_FRACTION : 0,
      });
      aligned.current = target;
    };
    align.current();
  });

  useEffect(() => {
    const box = scroller.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => align.current());
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="overflow-hidden rounded-card bg-surface-panel">
      <div ref={scroller} className="overflow-auto">
        <div
          className="grid min-w-[760px]"
          style={{ gridTemplateColumns: "56px repeat(7, minmax(0, 1fr))" }}
        >
          <div
            ref={header}
            className="sticky top-0 z-20 h-11 border-b border-border bg-bg-primary"
          />
          {days.map((d) => (
            <div
              key={d}
              className="sticky top-0 z-20 flex h-11 items-center justify-center gap-1.5 border-b border-l border-border bg-bg-primary text-control"
            >
              <span className="text-text-muted">
                {DAY_NAMES[weekdayIndex(d)]}
              </span>
              <span
                className={cx(
                  "grid h-6 min-w-6 place-items-center rounded-full px-1.5 font-mono tabular-nums",
                  d === now.date
                    ? "bg-bg-inverse font-semibold text-text-inverse"
                    : "text-text-main",
                )}
              >
                {Number(d.slice(8, 10))}
              </span>
            </div>
          ))}
          {Array.from({ length: 24 }, (_, h) => (
            <div key={h} className="contents">
              <div
                data-hour={h}
                className="relative border-t border-border-light pr-2 pt-1.5 text-right font-mono text-[11px] tabular-nums text-text-light"
              >
                <span className={covered.includes(h) ? "invisible" : undefined}>
                  {String(h).padStart(2, "0")}:00
                </span>
                {showNow && h === nowHour && (
                  <span
                    className="pointer-events-none absolute right-1 z-[3] -translate-y-1/2 rounded-full bg-sig-red px-1.5 text-[11px] font-semibold tabular-nums leading-[16px] text-white"
                    style={{ top: nowTop }}
                  >
                    {clockLabel(now.minutes)}
                  </span>
                )}
              </div>
              {days.map((d) => {
                const wd = weekdayIndex(d);
                const score = showBest ? (best?.grid?.[wd]?.[h] ?? 0) : 0;
                const isTop = showBest && topSet.has(`${wd}|${h}`);
                const list = cells.get(`${d}|${h}`) ?? [];
                return (
                  <div
                    key={d}
                    role="button"
                    tabIndex={0}
                    aria-label={`Crear publicación ${d} ${h}:00`}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        onCreate(d, h);
                      }
                    }}
                    onClick={() => onCreate(d, h)}
                    className="group/cell relative flex min-h-[64px] cursor-pointer flex-col gap-1 border-l border-t border-border-light p-1 transition-colors hover:bg-[color-mix(in_srgb,var(--text-main)_3%,transparent)]"
                    style={
                      activityWash(score)
                        ? { background: activityWash(score) }
                        : undefined
                    }
                  >
                    {d === now.date && h === nowHour && (
                      <div
                        ref={line}
                        className="pointer-events-none absolute inset-x-0 z-[2]"
                        style={{ top: nowTop }}
                        aria-label={`Hora actual: ${clockLabel(now.minutes)} (zona de la marca)`}
                      >
                        <div className="h-[2px] -translate-y-1/2 bg-sig-red" />
                        <div className="absolute -left-[5px] top-0 h-[10px] w-[10px] -translate-y-1/2 rounded-full bg-sig-red" />
                      </div>
                    )}
                    {isTop && (
                      <span
                        className="absolute inset-y-1 left-0 w-[2px] rounded-full bg-sig-lime"
                        title="Una de las mejores horas"
                        aria-hidden
                      />
                    )}
                    {list.map((e) => (
                      <EntryChip
                        key={e.key}
                        entry={e}
                        onOpen={onOpen}
                        onHover={onHover}
                        showBusiness={showBusiness}
                      />
                    ))}
                    {list.length === 0 && (
                      <span className="pointer-events-none absolute inset-0 hidden place-items-center text-text-light group-hover/cell:grid">
                        <IconPlus size={14} />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {card}
    </div>
  );
}
