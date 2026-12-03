"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { activityLevel, activityWash } from "./activity-scale";
import { cx } from "./cx";
import { IconCalendar, IconChevronLeft, IconChevronRight, IconClock } from "./icons";


const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"];
const WEEKDAYS_SHORT = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

const pad = (n: number) => String(n).padStart(2, "0");
const parse = (d: string) => { const [y, m, day] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, day)); };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: string, n: number) => { const x = parse(d); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
const addMonths = (d: string, n: number) => { const x = parse(d.slice(0, 8) + "01"); x.setUTCMonth(x.getUTCMonth() + n); return iso(x); };
const weekday = (d: string) => (parse(d).getUTCDay() + 6) % 7;
const localToday = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };
const isDate = (v?: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

function clampDay(day: string, min?: string, max?: string) {
  if (min && day < min) return min;
  if (max && day > max) return max;
  return day;
}

export function formatDateLabel(d: string) {
  return `${WEEKDAYS_SHORT[weekday(d)]}, ${Number(d.slice(8))} ${MONTHS_SHORT[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
}

const TRIGGER =
  "inline-flex min-w-0 items-center justify-between text-left text-control text-text-main transition-colors " +
  "bg-field hover:border-border-strong focus:outline-none disabled:pointer-events-none disabled:opacity-40";
const SIZE = {
  md: "h-field gap-3 rounded-control border border-border-dark px-field-x",
  sm: "h-[30px] gap-2 rounded-[8px] border border-border px-2",
};
const PANEL = "fixed z-[80] rounded-menu border border-border-dark bg-bg-elevated p-3 shadow-menu";

type Pos = { top?: number; bottom?: number; left: number; up: boolean };

function usePopover<T extends HTMLElement = HTMLButtonElement>(width: number, height: number, returnFocus?: RefObject<HTMLElement>) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const trigger = useRef<T>(null);
  const panel = useRef<HTMLDivElement>(null);

  const place = useCallback(() => {
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const gap = 8, margin = 12;
    const up = r.bottom + gap + height > window.innerHeight - margin && r.top - gap - height >= margin;
    const left = Math.max(margin, Math.min(r.left, window.innerWidth - width - margin));
    const top = Math.max(margin, Math.min(r.bottom + gap, window.innerHeight - height - margin));
    setPos(up ? { bottom: window.innerHeight - r.top + gap, left, up } : { top, left, up });
  }, [width, height]);

  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !trigger.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); (returnFocus?.current ?? trigger.current)?.focus(); } };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place, returnFocus]);

  return { open, setOpen, pos, trigger, panel };
}

function Floating({ open, pos, width, panel, children, label }: {
  open: boolean; pos: Pos | null; width: number;
  panel: RefObject<HTMLDivElement>; children: ReactNode; label: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && pos && (
        <motion.div
          ref={panel}
          role="dialog"
          aria-label={label}
          data-bc-floating=""
          initial={{ opacity: 0, y: pos.up ? 4 : -4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: pos.up ? 4 : -4, scale: 0.98 }}
          transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] }}
          style={{ top: pos.top, bottom: pos.bottom, left: pos.left, width, maxHeight: `calc(100dvh - ${(pos.top ?? pos.bottom ?? 0) + 12}px)`, overflowY: "auto" }}
          className={cx(PANEL, pos.up ? "origin-bottom-left" : "origin-top-left")}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}


const DATE_W = 296, DATE_H = 364;

const dotColor = { orange: "bg-sig-orange", green: "bg-accent-green", blue: "bg-sig-blue" };

function DateDot({ color }: { color: keyof typeof dotColor }) {
  return <span aria-hidden="true" className={cx("h-1.5 w-1.5 shrink-0 rounded-full ring-1 ring-black/40", dotColor[color])} />;
}

export interface DateFieldDetail { label: string; content: ReactNode }

export interface DateFieldActivity {
  markers: ReadonlyArray<{ color: keyof typeof dotColor; label: string; has: (date: string) => boolean }>;
  detail?: (date: string) => DateFieldDetail | null;
  onVisibleRange?: (from: string, to: string) => void;
  notice?: ReactNode;
}

const HINT_W = 288;

function DayHint({ id, anchor, panel, children }: { id: string; anchor: DOMRect; panel?: DOMRect; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ top: number; left: number; width: number; columns: boolean; maxHeight: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const margin = 8, gap = 8;
    const maxHeight = window.innerHeight - margin * 2;
    const wideWidth = HINT_W * 2 + 12;
    const previous = { width: el.style.width, columnCount: el.style.columnCount, maxHeight: el.style.maxHeight };
    const scrolled = el.scrollTop;
    Object.assign(el.style, { width: `${HINT_W}px`, columnCount: "1", maxHeight: "none" });
    const natural = el.scrollHeight;
    Object.assign(el.style, previous);
    el.scrollTop = scrolled;
    const columns = natural > maxHeight && window.innerWidth - margin * 2 >= wideWidth;
    const width = columns ? wideWidth : HINT_W;
    const height = Math.min(columns ? Math.ceil(natural / 2) + 24 : natural, maxHeight);
    const clampTop = (top: number) => Math.max(margin, Math.min(top, window.innerHeight - height - margin));
    let next: { top: number; left: number };
    if (panel && panel.left - gap - width >= margin) next = { left: panel.left - gap - width, top: clampTop(anchor.top - 8) };
    else if (panel && panel.right + gap + width <= window.innerWidth - margin) next = { left: panel.right + gap, top: clampTop(anchor.top - 8) };
    else if (panel && panel.bottom + gap + height <= window.innerHeight - margin) next = { top: panel.bottom + gap, left: Math.max(margin, Math.min(panel.left, window.innerWidth - width - margin)) };
    else if (panel && panel.top - gap - height >= margin) next = { top: panel.top - gap - height, left: Math.max(margin, Math.min(panel.left, window.innerWidth - width - margin)) };
    else {
      const below = anchor.bottom + 6;
      const top = below + height <= window.innerHeight - margin ? below : Math.max(margin, anchor.top - 6 - height);
      next = { top, left: Math.max(margin, Math.min(anchor.left + anchor.width / 2 - width / 2, window.innerWidth - width - margin)) };
    }
    setLayout(current => current && current.top === next.top && current.left === next.left && current.width === width && current.columns === columns
      && current.maxHeight === maxHeight ? current : { ...next, width, columns, maxHeight });
  }, [anchor, panel, children]);
  return createPortal(
    <div ref={ref} id={id} role="tooltip" aria-hidden="true" data-bc-floating=""
      style={{ width: layout?.width ?? HINT_W, top: layout?.top ?? anchor.bottom + 6, left: layout?.left ?? anchor.left, maxHeight: layout?.maxHeight, visibility: layout ? "visible" : "hidden" }}
      className={cx("pointer-events-none fixed z-[90] overflow-y-auto overscroll-contain rounded-control border border-border-dark bg-surface-menu p-2.5 text-meta text-text-main shadow-menu [scrollbar-width:thin]",
        layout?.columns && "columns-2 gap-3")}>
      {children}
    </div>,
    document.body,
  );
}

export function DateField({ value, onChange, min, max, today, openAt, placeholder = "Elegir día", disabled, className, id, size = "md", activity, compact, clearable }: {
  value: string; onChange: (v: string) => void; min?: string; max?: string;
  today?: string; openAt?: string; placeholder?: string; disabled?: boolean; className?: string; id?: string; size?: keyof typeof SIZE; activity?: DateFieldActivity; compact?: boolean; clearable?: boolean;
}) {
  const { open, setOpen, pos, trigger, panel } = usePopover(DATE_W, DATE_H + (activity ? 24 : 0));
  const todayDate = today ?? localToday();
  const reference = isDate(openAt) ? openAt : todayDate;
  const startDay = isDate(value) ? value : clampDay(reference, min, max);
  const [month, setMonth] = useState(startDay.slice(0, 8) + "01");
  const [cursor, setCursor] = useState(startDay);
  const grid = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const [hint, setHint] = useState<{ day: string; rect: DOMRect; panel?: DOMRect; cell: HTMLElement } | null>(null);
  useEffect(() => { if (!open) setHint(null); }, [open]);
  useEffect(() => {
    const node = grid.current;
    if (!open || !hint || !node) return;
    const onWheel = (event: WheelEvent) => {
      const tip = document.getElementById(hintId);
      if (!tip || tip.scrollHeight <= tip.clientHeight) return;
      event.preventDefault();
      tip.scrollTop += event.deltaY;
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [open, hint, hintId]);
  useEffect(() => {
    if (!hint) return;
    const clear = (event: Event) => {
      if (event.target instanceof Element && event.target.id === hintId) return;
      setHint(current => current?.cell.isConnected
        ? { ...current, rect: current.cell.getBoundingClientRect(), panel: panel.current?.getBoundingClientRect() } : null);
    };
    window.addEventListener("scroll", clear, true);
    window.addEventListener("resize", clear);
    return () => { window.removeEventListener("scroll", clear, true); window.removeEventListener("resize", clear); };
  }, [hint, hintId, panel]);

  const allowed = (d: string) => clampDay(d, min, max) === d;

  const toggle = () => {
    if (!open) {
      setCursor(startDay);
      setMonth(startDay.slice(0, 8) + "01");
    }
    setOpen(!open);
  };

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>("[data-cursor=true]")?.focus());
    return () => cancelAnimationFrame(frame);
  }, [cursor, open]);

  const pick = (d: string) => { if (d ? !allowed(d) : !clearable) return; onChange(d); setOpen(false); trigger.current?.focus(); };
  const move = (d: string) => { setCursor(d); if (d.slice(0, 8) + "01" !== month) setMonth(d.slice(0, 8) + "01"); };

  const onKey = (e: ReactKeyboardEvent) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in step || ["PageUp", "PageDown", "Enter", " "].includes(e.key)) e.stopPropagation();
    if (e.key in step) { e.preventDefault(); move(addDays(cursor, step[e.key])); }
    else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const target = addMonths(cursor, e.key === "PageUp" ? -1 : 1);
      const last = addDays(addMonths(target, 1), -1);
      move(target.slice(0, 8) + pad(Math.min(Number(cursor.slice(8)), Number(last.slice(8)))));
    }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(cursor); }
  };

  const start = addDays(month, -weekday(month));
  const days = open ? Array.from({ length: 42 }, (_, i) => addDays(start, i)) : [];
  const onVisibleRange = activity?.onVisibleRange;
  useEffect(() => {
    if (open) onVisibleRange?.(start, addDays(start, 42));
  }, [open, start, onVisibleRange]);
  const prevMonth = addMonths(month, -1), nextMonth = addMonths(month, 1);
  const canPrev = !min || addDays(month, -1) >= min;
  const canNext = !max || nextMonth <= max;
  const mIdx = Number(month.slice(5, 7)) - 1;
  const navBtn = "grid h-8 w-8 place-items-center rounded-full text-text-muted transition-colors hover:bg-bg-tertiary hover:text-text-main disabled:pointer-events-none disabled:opacity-30";

  return (
    <>
      <button ref={trigger} id={id} type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open}
        onClick={toggle} className={cx(TRIGGER, SIZE[size], open && "border-border-strong", className ?? "w-full")}>
        {compact && isDate(value) ? <span className="truncate tabular-nums" title={formatDateLabel(value)}>
          <span aria-hidden="true">{value.slice(0, 4) === todayDate.slice(0, 4) ? formatDateLabel(value).slice(0, -5) : formatDateLabel(value).split(", ")[1]}</span>
          <span className="sr-only">{formatDateLabel(value)}</span>
        </span> : <span className={cx("truncate tabular-nums", !isDate(value) && "text-text-light")}>{isDate(value) ? formatDateLabel(value) : placeholder}</span>}
        {size === "md" && <IconCalendar size={16} className="shrink-0 text-text-light" />}
      </button>
      <Floating open={open} pos={pos} width={DATE_W} panel={panel} label="Elegir día">
        <div className="mb-2 flex items-center justify-between pl-1.5">
          <span className="text-control font-semibold capitalize text-text-main">{MONTHS[mIdx]} <span className="font-normal tabular-nums text-text-muted">{month.slice(0, 4)}</span></span>
          <span className="flex items-center gap-0.5">
            <button type="button" aria-label="Mes anterior" disabled={!canPrev} onClick={() => setMonth(prevMonth)} className={navBtn}><IconChevronLeft size={16} /></button>
            <button type="button" aria-label="Mes siguiente" disabled={!canNext} onClick={() => setMonth(nextMonth)} className={navBtn}><IconChevronRight size={16} /></button>
          </span>
        </div>
        <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-medium text-text-light">
          {WEEKDAYS.map((d) => <span key={d} className="py-1">{d}</span>)}
        </div>
        <div ref={grid} role="grid" onKeyDown={onKey} className="grid grid-cols-7 gap-y-0.5">
          {days.map((d) => {
            const inMonth = d.slice(0, 7) === month.slice(0, 7);
            const sel = d === value, isToday = d === todayDate, ok = allowed(d);
            const marks = activity?.markers.filter(marker => marker.has(d)) ?? [];
            const detail = marks.length ? activity?.detail?.(d) ?? null : null;
            const label = [formatDateLabel(d), ...(isToday ? ["Hoy"] : []), ...(detail ? [detail.label] : marks.map(marker => marker.label))].join(", ");
            const showHint = (target: HTMLElement) => setHint({ day: d, cell: target, rect: target.getBoundingClientRect(), panel: panel.current?.getBoundingClientRect() });
            return (
              <button key={d} type="button" role="gridcell" aria-selected={sel} aria-disabled={!ok} tabIndex={d === cursor ? 0 : -1}
                data-cursor={d === cursor} onClick={() => pick(d)}
                onPointerEnter={event => { if (event.pointerType !== "touch") showHint(event.currentTarget); }}
                onPointerLeave={() => setHint(current => current?.day === d ? null : current)}
                onFocus={event => { if (event.currentTarget.matches(":focus-visible")) showHint(event.currentTarget); }}
                onBlur={() => setHint(current => current?.day === d ? null : current)}
                aria-label={label} aria-current={isToday ? "date" : undefined}
                className={cx(
                  "relative mx-auto grid h-9 w-9 place-items-center rounded-full text-control tabular-nums transition-colors focus-visible:ring-1 focus-visible:ring-border-strong",
                  sel ? "bg-bg-inverse font-semibold text-text-inverse"
                    : !ok ? "cursor-default text-text-light"
                      : inMonth ? "text-text-main hover:bg-bg-tertiary" : "text-text-light hover:bg-bg-tertiary",
                  isToday && !sel && "font-semibold",
                )}>
                <span className={cx(!ok && !sel && "opacity-35")}>{Number(d.slice(8))}</span>
                {activity && (isToday || marks.length > 0) ? <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0.5 flex justify-center gap-0.5">
                  {isToday && <DateDot color="orange" />}
                  {marks.map(marker => <DateDot key={marker.color} color={marker.color} />)}
                </span> : isToday && <span aria-hidden="true" className={cx("absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full", sel ? "bg-current" : "bg-sig-orange")} />}
              </button>
            );
          })}
        </div>
        {open && hint && (() => {
          const detail = activity?.markers.some(marker => marker.has(hint.day)) ? activity.detail?.(hint.day) : null;
          return detail ? <DayHint id={hintId} anchor={hint.rect} panel={hint.panel}>
            <p className="mb-1.5 font-medium text-text-secondary">{formatDateLabel(hint.day)}{hint.day === todayDate ? " · hoy" : ""}</p>
            {detail.content}
          </DayHint> : null;
        })()}
        {activity && <div role="status" className="mt-1 min-h-4 px-1.5 text-meta text-text-muted">{activity.notice}</div>}
        <div className="mt-2 flex items-center justify-between border-t border-border pt-2.5">
          <span className="pl-1.5 text-meta text-text-light">{isDate(value) ? formatDateLabel(value) : "Sin día"}</span>
          {clearable && isDate(value) && <button type="button" onClick={() => pick("")}
            className="ml-auto rounded-button px-2 py-1 text-meta text-text-muted hover:bg-bg-tertiary hover:text-text-main">Quitar fecha</button>}
          <button type="button" disabled={!allowed(todayDate)} onClick={() => pick(todayDate)}
            className="rounded-button px-2.5 py-1 text-meta font-medium text-text-main transition-colors hover:bg-bg-tertiary disabled:opacity-30">Hoy</button>
        </div>
      </Floating>
    </>
  );
}




export interface TimeFieldActivity {
  levels: ReadonlyArray<number> | null;
  tops?: ReadonlyArray<number>;
  title: ReactNode;
  source?: ReactNode;
  notice?: ReactNode;
}

export function parseTimeInput(raw: string): string | null {
  const text = raw.trim().toLowerCase().replace(/\s*h\s*$/, "");
  const match = /^(\d{1,2})(?:[:.,h\s]?(\d{2}))?$/.exec(text) ?? /^(\d{1,2})[:.,h\s](\d)$/.exec(text);
  if (!match) return null;
  const hour = Number(match[1]), minute = Number(match[2] ?? 0);
  if (hour > 23 || minute > 59) return null;
  return `${pad(hour)}:${pad(minute)}`;
}

const TIME_W = 212, TIME_ACTIVITY_W = 264, TIME_H = 320, TIME_ACTIVITY_H = 420;
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const ACTIVITY_LABEL = { alta: "actividad alta", media: "actividad media", baja: "actividad baja" } as const;

export function TimeField({ value, onChange, step = 5, disabled, className, id, activity, onOpenChange, label = "Hora" }: {
  value: string; onChange: (v: string) => void;
  step?: number; disabled?: boolean; className?: string; id?: string;
  activity?: TimeFieldActivity; onOpenChange?: (open: boolean) => void; label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { open, setOpen, pos, trigger, panel } = usePopover<HTMLDivElement>(activity ? TIME_ACTIVITY_W : TIME_W, activity ? TIME_ACTIVITY_H : TIME_H, input);
  const ok = /^\d{2}:\d{2}$/.test(value);
  const [h, m] = ok ? value.split(":") : ["", ""];
  const [exact, setExact] = useState(() => step <= 1 || (!!m && Number(m) % step !== 0));
  const [draft, setDraft] = useState<string | null>(null);
  const minuteStep = exact ? 1 : step;
  const hours = Array.from({ length: 24 }, (_, i) => pad(i));
  const minutes = Array.from(new Set([...Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => pad(i * minuteStep)), ...(m ? [m] : [])])).sort();
  const cols = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const fromInput = useRef(false);
  const report = useRef(onOpenChange);
  report.current = onOpenChange;
  useEffect(() => { report.current?.(open); }, [open]);
  useEffect(() => () => { report.current?.(false); }, []);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      cols.current?.querySelectorAll<HTMLElement>("[aria-selected=true]").forEach((el) => {
        const list = el.parentElement!;
        list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.clientHeight / 2;
      });
      if (!fromInput.current) cols.current?.querySelector<HTMLElement>("[data-col=hour] [tabindex='0']")?.focus();
      fromInput.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    cols.current?.querySelectorAll<HTMLElement>("[aria-selected=true]").forEach((el) => el.scrollIntoView({ block: "nearest" }));
  }, [open, value]);

  const set = (nh: string, nm: string) => onChange(`${nh}:${nm}`);
  const pickHour = (x: string) => set(x, m || "00");
  const pickMinute = (x: string) => set(h || "12", x);
  const done = () => { setOpen(false); input.current?.focus(); };
  const commit = () => {
    if (draft === null) return;
    const next = parseTimeInput(draft);
    setDraft(null);
    if (next && next !== value) {
      if (Number(next.slice(3)) % step !== 0) setExact(true);
      onChange(next);
    }
  };
  const nudge = (delta: number) => {
    const base = ok ? Number(h) * 60 + Number(m) : 12 * 60;
    const next = (Math.round((base + delta) / Math.abs(delta)) * Math.abs(delta) + 1440) % 1440;
    onChange(`${pad(Math.floor(next / 60))}:${pad(next % 60)}`);
  };

  const onInputKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Tab" && open) setOpen(false);
    if (e.key === "Enter") { e.preventDefault(); commit(); if (open) setOpen(false); }
    else if (e.key === "ArrowDown" && e.altKey) { e.preventDefault(); commit(); setOpen(true); }
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setDraft(null); nudge((e.key === "ArrowUp" ? 1 : -1) * minuteStep); }
  };

  const onListKey = (column: "hour" | "minute") => (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = column === "hour" ? hours : minutes;
    const current = column === "hour" ? h : m;
    const index = Math.max(0, items.indexOf(current));
    const jump: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 6, PageUp: -6 };
    let next: number | null = null;
    if (e.key in jump) next = Math.max(0, Math.min(items.length - 1, index + jump[e.key]));
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      cols.current?.querySelector<HTMLElement>(`[data-col=${column === "hour" ? "minute" : "hour"}] [tabindex='0']`)?.focus();
      return;
    } else if (e.key === "Enter") { e.preventDefault(); done(); return; }
    if (next === null) return;
    e.preventDefault();
    if (column === "hour") pickHour(items[next]); else pickMinute(items[next]);
    requestAnimationFrame(() => cols.current?.querySelector<HTMLElement>(`[data-col=${column}] [data-value="${items[next!]}"]`)?.focus());
  };

  const tops = new Set(activity?.tops ?? []);
  const levels = activity?.levels ?? null;
  const hourLabel = (x: string) => {
    const score = levels?.[Number(x)];
    const level = activityLevel(score);
    return [`${x}:00`, level && ACTIVITY_LABEL[level], tops.has(Number(x)) && "una de las mejores horas"].filter(Boolean).join(", ");
  };
  const cell = (on: boolean) => cx("relative h-8 w-full shrink-0 rounded-control text-control tabular-nums transition-colors focus:outline-none focus-visible:border focus-visible:border-border-strong",
    on ? "bg-bg-inverse font-semibold text-text-inverse" : "text-text-main hover:bg-bg-tertiary");
  const list = "relative flex h-[212px] flex-col gap-0.5 overflow-y-auto overscroll-contain pr-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

  return (
    <>
      <div ref={trigger} className={cx(TRIGGER, SIZE.md, "gap-1 pr-1", open && "border-border-strong", disabled && "pointer-events-none opacity-40",
        "focus-within:border-border-strong", className ?? "w-full")}>
        <input ref={input} id={id} type="text" inputMode="numeric" autoComplete="off" disabled={disabled} aria-label={id ? undefined : label}
          value={draft ?? (ok ? value : "")} placeholder="--:--" maxLength={5}
          onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={onInputKey}
          onFocus={(e) => e.currentTarget.select()}
          onClick={() => { if (!open) { fromInput.current = true; setOpen(true); } }}
          className="h-full w-full min-w-0 bg-transparent tabular-nums text-text-main placeholder:text-text-light focus:outline-none" />
        <button type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined}
          aria-label={`Elegir ${lower(label)}`} onClick={() => { commit(); setOpen((o) => !o); }}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-control text-text-light transition-colors hover:bg-bg-tertiary hover:text-text-main focus:outline-none focus-visible:border focus-visible:border-border-strong">
          <IconClock size={16} />
        </button>
      </div>
      <Floating open={open} pos={pos} width={activity ? TIME_ACTIVITY_W : TIME_W} panel={panel} label={`Elegir ${lower(label)}`}>
        <div id={panelId}>
          {activity && (
            <div className="mb-2.5 px-0.5">
              <p className="truncate text-meta font-medium text-text-secondary">{activity.title}</p>
              {levels ? (
                <div aria-hidden="true" className="mt-2">
                  <div className="flex h-7 items-end gap-px">
                    {hours.map((x, i) => {
                      const score = levels[i] ?? 0;
                      const level = activityLevel(score);
                      return (
                        <button key={x} type="button" tabIndex={-1} title={hourLabel(x)} onClick={() => pickHour(x)}
                          className="relative flex h-full flex-1 items-end rounded-[2px] hover:bg-bg-tertiary">
                          <span className={cx("block w-full rounded-[2px]", level ? "bg-ink-lime" : "bg-border-dark", !tops.has(i) && level && "opacity-60")}
                            style={{ height: level ? `${Math.max(12, Math.round(score * 100))}%` : 2 }} />
                          {x === h && <span className="absolute -bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-text-main" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex justify-between font-mono text-[10px] tabular-nums text-text-light"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
                  {activity.source && <p className="mt-1 truncate text-[11px] text-text-light">Según {activity.source}</p>}
                </div>
              ) : (
                <p role="status" className="mt-1 text-meta text-text-light">{activity.notice ?? "Sin datos de actividad."}</p>
              )}
            </div>
          )}
          <div className="mb-1.5 grid grid-cols-2 gap-2 text-center text-[11px] font-medium text-text-light"><span>Hora</span><span>Min</span></div>
          <div ref={cols} className="grid grid-cols-2 gap-2">
            <div data-col="hour" className={list} role="listbox" aria-label="Hora" onKeyDown={onListKey("hour")}>
              {hours.map((x) => {
                const on = x === h;
                const wash = activityWash(levels?.[Number(x)]);
                return (
                  <button key={x} type="button" role="option" data-value={x} aria-selected={on} aria-label={hourLabel(x)}
                    tabIndex={on || (!h && x === "12") ? 0 : -1} onClick={() => pickHour(x)} className={cell(on)}
                    style={!on && wash ? { background: wash } : undefined}>
                    {tops.has(Number(x)) && <span aria-hidden="true" className="absolute inset-y-1 left-0.5 w-[2px] rounded-full bg-sig-lime" />}
                    {x}
                  </button>
                );
              })}
            </div>
            <div data-col="minute" className={list} role="listbox" aria-label="Minutos" onKeyDown={onListKey("minute")}>
              {minutes.map((x) => {
                const on = x === m;
                return <button key={x} type="button" role="option" data-value={x} aria-selected={on} tabIndex={on || (!m && x === "00") ? 0 : -1}
                  onClick={() => pickMinute(x)} className={cell(on)}>{x}</button>;
              })}
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2.5">
            {step > 1 ? (
              <label className="inline-flex cursor-pointer items-center gap-2 pl-0.5 text-meta text-text-muted">
                <button type="button" role="switch" aria-checked={exact} onClick={() => setExact((v) => !v)}
                  className={cx("relative h-4 w-7 shrink-0 rounded-full border transition-colors focus:outline-none focus-visible:border-border-strong",
                    exact ? "border-transparent bg-bg-inverse" : "border-border-dark bg-surface-inset")}>
                  <span className={cx("absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full transition-[left]", exact ? "left-[13px] bg-text-inverse" : "left-0.5 bg-text-light")} />
                </button>
                Minuto exacto
              </label>
            ) : <span />}
            <button type="button" onClick={done}
              className="rounded-button px-2.5 py-1 text-meta font-medium text-text-main transition-colors hover:bg-bg-tertiary focus:outline-none focus-visible:border focus-visible:border-border-strong">Listo</button>
          </div>
        </div>
      </Floating>
    </>
  );
}
