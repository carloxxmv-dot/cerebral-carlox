"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "signal";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-bg-inverse text-text-inverse hover:opacity-85",
  secondary: "bg-bg-tertiary text-text-main hover:bg-[color-mix(in_srgb,var(--bg-tertiary)_90%,var(--text-main))]",
  outline: "border border-border-dark text-text-main hover:border-border-strong hover:bg-bg-tertiary",
  ghost: "text-text-muted hover:text-text-main hover:bg-bg-tertiary",
  danger: "bg-[var(--danger-bg)] text-[var(--danger-fg)] hover:bg-[var(--danger-bg-hover)]",
  signal: "bg-sig-lime text-black hover:brightness-110",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "h-control-sm px-button-sm text-xs gap-1.5",
  md: "h-control-md px-button-md text-control gap-1.5",
  lg: "h-control-lg px-button-lg text-sm gap-2",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leading?: ReactNode;
  trailing?: ReactNode;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", leading, trailing, loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-button font-medium",
        "transition-[background-color,border-color,color,opacity,filter] duration-150",
        "border border-transparent focus-visible:border-border-strong disabled:pointer-events-none disabled:opacity-40",
        size !== "sm" ? "touch-target" : "touch-hit",
        VARIANT[variant],
        SIZE[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner /> : leading}
      {children}
      {trailing}
    </button>
  );
});

export function IconButton({
  label,
  className,
  size = "md",
  variant = "ghost",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; size?: "sm" | "md"; variant?: ButtonVariant }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cx(
        "touch-hit inline-flex shrink-0 items-center justify-center rounded-button transition-colors duration-150 disabled:opacity-40",
        "border border-transparent focus-visible:border-border-strong",
        size === "sm" ? "h-control-sm w-control-sm" : "h-control-md w-control-md",
        VARIANT[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx("h-3.5 w-3.5 animate-spin", className)} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" />
      <path d="M17.5 10A7.5 7.5 0 0 0 10 2.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
