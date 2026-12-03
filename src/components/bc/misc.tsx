"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cx } from "./cx";
import { IconChevronDown } from "./icons";

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-border-dark bg-bg-tertiary px-1 font-term text-[10px] text-text-muted">
      {children}
    </kbd>
  );
}

export function Divider({ className, label }: { className?: string; label?: ReactNode }) {
  if (!label) return <hr className={cx("border-border", className)} />;
  return (
    <div className={cx("flex items-center gap-3", className)}>
      <span className="h-px flex-1 bg-border" />
      <span className="eyebrow">{label}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function BulletList({ items, className }: { items: ReactNode[]; className?: string }) {
  return (
    <ul className={cx("flex flex-col gap-1.5", className)}>
      {items.map((it, i) => (
        <li key={i} className="relative pl-4 text-control leading-snug text-text-muted before:absolute before:left-0 before:top-2 before:h-1 before:w-1 before:rounded-full before:bg-text-light before:content-['']">
          {it}
        </li>
      ))}
    </ul>
  );
}

export function KeyValue({ rows, className }: { rows: { k: ReactNode; v: ReactNode }[]; className?: string }) {
  return (
    <dl className={cx("grid grid-cols-[minmax(0,140px)_minmax(0,1fr)] gap-x-4 gap-y-2", className)}>
      {rows.map((r, i) => (
        <div key={i} className="contents">
          <dt className="truncate text-control text-text-light">{r.k}</dt>
          <dd className="min-w-0 truncate text-control text-text-main">{r.v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Avatar({ name, src, size = 28, noReferrer }: { name: string; src?: string | null; size?: number; noReferrer?: boolean }) {
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const [broken, setBroken] = useState<string | null>(null);
  const show = src && broken !== src;
  return (
    <span
      className="inline-grid shrink-0 place-items-center overflow-hidden rounded-full border border-border-dark bg-bg-tertiary text-[11px] font-semibold text-text-secondary"
      style={{ width: size, height: size }}
    >
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} referrerPolicy={noReferrer ? "no-referrer" : undefined} onError={() => setBroken(src)} className="h-full w-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton rounded-lg", className)} />;
}

export function Callout({
  signal = "var(--sig-yellow)",
  title,
  children,
  className,
}: {
  signal?: string;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx("rounded-card px-4 py-3", className)}
      style={{ background: `color-mix(in srgb, ${signal} var(--tint-signal), var(--surface-panel))` }}
    >
      {title && <p className="text-control font-semibold text-text-main">{title}</p>}
      {children && <div className="mt-0.5 text-control text-text-muted">{children}</div>}
    </div>
  );
}

export function AccordionRow({
  label,
  value,
  children,
  defaultOpen,
}: {
  label: ReactNode;
  value?: ReactNode;
  children?: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className={cx("rounded-card border bg-surface-panel transition-colors [--panel-pad:var(--card-padding)]", open ? "border-border-dark" : "border-transparent")}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-panel py-3 text-left"
      >
        <span className="text-control font-medium uppercase tracking-[0.12em] text-text-muted">{label}</span>
        <span className="flex items-center gap-3 text-control text-text-muted">
          {value}
          <IconChevronDown size={16} className={cx("transition-transform", open && "rotate-180")} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && children && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="px-panel pb-panel">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border-dark bg-bg-elevated px-2.5 py-1.5 text-meta text-text-main opacity-0 shadow-menu transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {content}
      </span>
    </span>
  );
}
