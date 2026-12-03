import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export function Card({
  className,
  padded = true,
  compact,
  selected,
  interactive,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { padded?: boolean; compact?: boolean; selected?: boolean; interactive?: boolean }) {
  return (
    <div
      className={cx(
        "min-w-0 rounded-card border bg-surface-panel",
        selected ? "border-border-strong" : "border-transparent",
        interactive && "cursor-pointer transition-colors duration-150 hover:bg-surface-hover focus-visible:border-border-strong",
        compact ? "[--panel-pad:var(--card-padding-compact)]" : "[--panel-pad:var(--card-padding)]",
        padded && "p-panel",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  label,
  meta,
  dot,
  className,
}: {
  label: ReactNode;
  meta?: ReactNode;
  dot?: string;
  className?: string;
}) {
  return (
    <div className={cx("mb-3 flex min-h-5 items-center justify-between gap-3", className)}>
      <span className="flex items-center gap-2 text-eyebrow font-semibold uppercase text-text-secondary">
        {dot && <span className="status-light" style={{ color: dot }} />}
        {label}
      </span>
      {meta && <span className="truncate text-meta text-text-light">{meta}</span>}
    </div>
  );
}

export function Panel({
  title,
  description,
  children,
  footer,
  tone = "default",
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  tone?: "default" | "danger";
  className?: string;
}) {
  return (
    <section
      className={cx(
        "min-w-0 rounded-card border bg-surface-panel [--panel-pad:var(--card-padding)]",
        tone === "danger" ? "border-[color-mix(in_srgb,var(--sig-red)_25%,transparent)]" : "border-transparent",
        className,
      )}
    >
      <header className="px-panel pt-panel">
        <h3 className="text-h3 font-semibold text-text-main">{title}</h3>
        {description && <p className="mt-1 text-control text-text-light">{description}</p>}
        <hr className="mt-3 border-border" />
      </header>
      {children && <div className="px-panel py-3">{children}</div>}
      {footer && <div className="flex items-center justify-end gap-control px-panel pb-panel">{footer}</div>}
    </section>
  );
}

export function Band({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("-mx-panel border-y border-border-light px-panel", className)}>{children}</div>;
}
