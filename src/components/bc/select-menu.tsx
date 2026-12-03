"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cx } from "./cx";
import { IconCheck, IconChevronRight, IconSelector } from "./icons";

export interface MenuOption<T extends string> {
  value: T;
  label: ReactNode;
  hint?: ReactNode;
  divider?: boolean;
  submenu?: boolean;
}

export function SelectMenu<T extends string>({
  value,
  options,
  onChange,
  align = "right",
  leading,
  className,
  menuClassName,
  id,
  disabled = false,
}: {
  value: T;
  options: MenuOption<T>[];
  onChange: (v: T) => void;
  align?: "left" | "right";
  leading?: ReactNode;
  className?: string;
  menuClassName?: string;
  id?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey, true); };
  }, [open]);

  return (
    <div ref={ref} className={cx("relative inline-block", className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="touch-target inline-flex h-field items-center gap-2 rounded-control border border-border-dark bg-surface-panel px-field-x text-control font-medium text-text-main transition-colors hover:border-border-strong disabled:pointer-events-none disabled:opacity-40"
      >
        {leading}
        <span className="truncate">{current?.label}</span>
        <IconSelector size={14} className="text-text-light" />
      </button>
      <AnimatePresence>
        {open && !disabled && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className={cx(
              "absolute z-50 mt-1.5 min-w-[220px] overflow-hidden rounded-menu border border-border-dark bg-surface-menu p-1.5 shadow-menu",
              align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left",
              menuClassName,
            )}
          >
            {options.map((o) => (
              <li key={o.value}>
                {o.divider && <div className="mx-2 my-1.5 h-px bg-border" />}
                <button
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  className="flex w-full items-center justify-between gap-4 rounded-control px-2.5 py-1.5 text-left text-control text-text-main transition-colors hover:bg-bg-tertiary"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">{o.label}</span>
                    {o.hint && <span className="text-meta text-text-light">{o.hint}</span>}
                  </span>
                  {o.value === value && <IconCheck size={16} />}
                  {o.submenu && o.value !== value && <IconChevronRight size={16} className="text-text-light" />}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
