import type { ReactNode } from "react";
import { cx } from "./cx";

export type Signal = "orange" | "blue" | "yellow" | "lime" | "red" | "pink" | "cyan" | "neutral";

export const SIGNAL_HEX: Record<Exclude<Signal, "neutral">, string> = {
  orange: "#FF6A1A",
  blue: "#2F6BFF",
  yellow: "#FFE135",
  lime: "#B8F23A",
  red: "#FF4433",
  pink: "#FF5FC8",
  cyan: "#68E8FA",
};

export function Tag({ children, icon, className }: { children: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex h-7 items-center gap-1.5 rounded-chip border border-border bg-bg-tertiary px-2 font-term text-[11px] uppercase tracking-[0.03em] text-text-secondary",
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

export function Badge({
  children,
  signal = "neutral",
  dot,
  className,
}: {
  children: ReactNode;
  signal?: Signal;
  dot?: boolean;
  className?: string;
}) {
  const color = signal === "neutral" ? undefined : SIGNAL_HEX[signal];
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-badge px-2 text-xs font-medium",
        signal === "neutral" && "bg-bg-tertiary text-text-secondary",
        className,
      )}
      style={color ? { color: `var(--ink-${signal})`, background: `color-mix(in srgb, ${color} 14%, transparent)` } : undefined}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full" style={{ background: color || "currentColor" }} />}
      {children}
    </span>
  );
}

export function StatusLight({
  signal = "lime",
  label,
  pulse,
  className,
}: {
  signal?: Exclude<Signal, "neutral">;
  label?: ReactNode;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <span className={cx("inline-flex items-center gap-2 text-control text-text-muted", className)}>
      <span className={cx("status-light", pulse && "animate-pulse-dot")} style={{ color: SIGNAL_HEX[signal] }} />
      {label}
    </span>
  );
}

export function Delta({ value, invert, className }: { value: number | null | undefined; invert?: boolean; className?: string }) {
  if (value === null || value === undefined || !isFinite(value)) {
    return <span className={cx("font-mono text-meta text-text-light", className)}>—</span>;
  }
  const good = invert ? value < 0 : value > 0;
  const flat = Math.abs(value) < 0.05;
  return (
    <span
      className={cx("font-mono text-meta font-medium", flat ? "text-text-light" : good ? "text-accent-green" : "text-accent-red", className)}
    >
      {flat ? "■" : value > 0 ? "▲" : "▼"} {Math.abs(value).toFixed(1)}%
    </span>
  );
}
