"use client";

import { motion } from "framer-motion";
import { useId, type ReactNode } from "react";
import { cx } from "./cx";

export interface PillTab<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  locked?: boolean;
  disabled?: boolean;
  count?: number;
}

export function PillTabs<T extends string>({
  tabs,
  value,
  onChange,
  tone = "solid",
  size = "md",
  className,
}: {
  tabs: PillTab<T>[];
  value: T;
  onChange: (v: T) => void;
  tone?: "solid" | "soft";
  size?: "sm" | "md";
  className?: string;
}) {
  const id = useId();
  return (
    <div
      role="tablist"
      className={cx(
        "inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-border bg-bg-primary p-1 scrollbar-none",
        className,
      )}
    >
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="tab"
            aria-selected={active}
            disabled={t.disabled}
            onClick={() => onChange(t.value)}
            className={cx(
              "touch-target relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full transition-colors",
              size === "sm" ? "px-3 py-1 text-xs" : "px-4 py-1.5 text-xs",
              active
                ? tone === "solid" ? "font-medium text-text-inverse" : "font-medium text-text-main"
                : t.disabled
                  ? "cursor-not-allowed text-text-light"
                  : "text-text-muted hover:text-text-main",
            )}
          >
            {active && (
              <motion.span
                layoutId={`pill-${id}`}
                className={cx("absolute inset-0 rounded-full", tone === "solid" ? "bg-bg-inverse" : "bg-bg-tertiary")}
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {t.icon}
              {t.label}
              {t.locked && <LockGlyph />}
              {t.count !== undefined && <span className="font-mono text-text-light">{t.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function LockGlyph() {
  return (
    <svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="4.5" y="8.5" width="11" height="8" rx="2" />
      <path d="M7 8.5V6.5a3 3 0 0 1 6 0v2" />
    </svg>
  );
}
