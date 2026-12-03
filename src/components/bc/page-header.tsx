import type { ReactNode } from "react";
import { cx } from "./cx";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  display,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  display?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("mb-header flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1
          className={cx(
            "text-text-main",
            display ? "font-title text-display" : "text-h1 font-semibold tracking-tight",
          )}
        >
          {title}
        </h1>
        {description && <p className="mt-1 max-w-[65ch] text-control text-text-light">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-control">{actions}</div>}
    </div>
  );
}

export function SectionLabel({ index, children, className }: { index?: string | number; children: ReactNode; className?: string }) {
  return (
    <div className={cx("mb-3 flex items-baseline gap-2.5", className)}>
      {index !== undefined && (
        <span className="font-term text-[11px] font-bold tracking-wider text-text-light">
          {String(index).padStart(2, "0")}
        </span>
      )}
      <span className="text-eyebrow font-medium uppercase text-text-muted">{children}</span>
    </div>
  );
}

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cx("font-title text-h1 text-text-main", className)}>{children}</h2>;
}
