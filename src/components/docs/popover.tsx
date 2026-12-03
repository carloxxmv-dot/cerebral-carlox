"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cx } from "@/components/bc";
import { WB_FONT_VARS } from "@/components/pizarra/fonts";

export function Popover({
  anchor,
  open,
  onClose,
  children,
  className,
  align = "start",
}: {
  anchor: RefObject<HTMLElement>;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  align?: "start" | "end";
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; maxH: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      const p = panel.current;
      if (!a) return;
      const w = p?.offsetWidth ?? 240;
      const vw = window.innerWidth;
      let left = align === "end" ? a.right - w : a.left;
      left = Math.max(8, Math.min(left, vw - w - 8));
      const top = a.bottom + 6;
      setPos({ top, left, maxH: Math.max(160, window.innerHeight - top - 12) });
    };
    place();
    const raf = requestAnimationFrame(place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, anchor, align]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [open, onClose, anchor]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={panel}
      role="dialog"
      className={cx(
        WB_FONT_VARS,
        "cc-doc-chrome fixed z-[80] overflow-y-auto rounded-menu border border-border-dark bg-bg-elevated p-1.5 text-text-main shadow-menu",
        className,
      )}
      style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, maxHeight: pos?.maxH }}
      onMouseDown={(e) => {
        const t = e.target as HTMLElement;
        if (!t.closest("input, textarea, select, label")) e.preventDefault();
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

export function MenuItem({
  children,
  onSelect,
  active,
  disabled,
  trailing,
  style,
  onHover,
  onLeave,
}: {
  children: ReactNode;
  onSelect: () => void;
  onHover?: () => void;
  onLeave?: () => void;
  active?: boolean;
  disabled?: boolean;
  trailing?: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onSelect}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      onFocus={onHover}
      onBlur={onLeave}
      className={cx(
        "flex w-full min-h-9 items-center justify-between gap-3 rounded-[10px] px-2.5 py-1.5 text-left text-control transition-colors",
        "[@media(pointer:coarse)]:min-h-11",
        "disabled:pointer-events-none disabled:opacity-35",
        active ? "bg-bg-tertiary text-text-main" : "text-text-secondary hover:bg-bg-tertiary hover:text-text-main",
      )}
    >
      <span className="min-w-0 truncate" style={style}>{children}</span>
      {trailing ?? (active ? <span className="text-meta text-text-light">✓</span> : null)}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="mx-1 my-1 h-px bg-border" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-2.5 pb-1 pt-2 font-term text-[10px] uppercase tracking-[0.16em] text-text-light">{children}</div>;
}
