"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cx } from "./cx";
import { IconSearch } from "./icons";

const FIELD =
  "w-full min-w-0 rounded-control border border-border-dark bg-field px-field-x text-control text-text-main " +
  "placeholder:text-text-light transition-colors focus:border-border-strong focus:outline-none " +
  "disabled:pointer-events-none disabled:opacity-40 aria-[invalid=true]:border-accent-red";

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  className,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-2", className)}>
      {label && <label htmlFor={htmlFor} className="text-meta font-medium text-text-muted">{label}</label>}
      {children}
      {error ? (
        <p className="text-meta text-accent-red">{error}</p>
      ) : hint ? (
        <p className="text-meta text-text-light">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { mono?: boolean }>(
  function Input({ className, mono, ...rest }, ref) {
    return <input ref={ref} className={cx(FIELD, "h-field", mono && "font-term uppercase tracking-[0.08em]", className)} {...rest} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} className={cx(FIELD, "min-h-[88px] py-2 text-body", className)} {...rest} />;
  },
);

export function InputAffix({
  prefix,
  suffix,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { prefix?: ReactNode; suffix?: ReactNode }) {
  return (
    <div className={cx("flex h-field min-w-0 items-center gap-1 rounded-control border border-border-dark bg-field px-field-x focus-within:border-border-strong", className)}>
      {prefix && <span className="shrink-0 text-control text-text-light">{prefix}</span>}
      <input className="min-w-0 flex-1 bg-transparent text-control text-text-main outline-none placeholder:text-text-light" {...rest} />
      {suffix && <span className="shrink-0 text-control text-text-light">{suffix}</span>}
    </div>
  );
}

export function SearchInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={cx("flex h-field min-w-0 items-center gap-2 rounded-full border border-transparent bg-surface-inset px-3 focus-within:border-border-strong", className)}>
      <IconSearch size={14} className="shrink-0 text-text-light" />
      <input className="min-w-0 flex-1 bg-transparent text-control text-text-main outline-none placeholder:text-text-light" {...rest} />
    </div>
  );
}

export function RadioGroup<T extends string>({
  value,
  onChange,
  options,
  name,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; hint?: ReactNode }[];
  name?: string;
  className?: string;
}) {
  const auto = useId();
  return (
    <div role="radiogroup" className={cx("-ml-2.5 grid gap-0.5", className)}>
      {options.map((o) => {
        const checked = o.value === value;
        return (
          <label key={o.value} className="flex cursor-pointer items-center gap-2.5 rounded-control px-2.5 py-1.5 transition hover:bg-bg-tertiary">
            <input type="radio" name={name || auto} className="sr-only" checked={checked} onChange={() => onChange(o.value)} />
            <span className={cx("grid h-4 w-4 shrink-0 place-items-center rounded-full border", checked ? "border-text-main" : "border-border-dark")}>
              {checked && <span className="h-2 w-2 rounded-full bg-text-main" />}
            </span>
            <span className="flex flex-col">
              <span className="text-control text-text-secondary">{o.label}</span>
              {o.hint && <span className="text-meta text-text-light">{o.hint}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx("inline-flex cursor-pointer items-center gap-2 text-control text-text-secondary", className)}>
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={cx("grid h-4 w-4 place-items-center rounded-[5px] border transition-colors", checked ? "border-text-main bg-text-main text-text-inverse" : "border-border-dark")}>
        {checked && (
          <svg width="10" height="10" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8" /></svg>
        )}
      </span>
      {label}
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  signal,
  size = "md",
  disabled = false,
  className,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: ReactNode;
  signal?: boolean;
  size?: "sm" | "md";
  disabled?: boolean;
  className?: string;
}) {
  const compact = size === "sm";
  return (
    <label className={cx("inline-flex items-center justify-between", compact ? "touch-target gap-2 text-meta" : "gap-3 text-control",
      disabled ? "cursor-default text-text-light" : "cursor-pointer text-text-main", className)}>
      {label}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative shrink-0 rounded-full transition-colors duration-200 focus-visible:border focus-visible:border-border-strong disabled:opacity-50",
          compact ? "h-4 w-7" : "h-6 w-11",
          checked ? (signal ? "bg-sig-lime" : "bg-bg-inverse") : "bg-bg-tertiary ring-1 ring-inset ring-border-dark",
        )}
      >
        <span
          className={cx(
            "absolute left-0 rounded-full transition-transform duration-200",
            compact ? "top-0.5 h-3 w-3" : "top-1 h-4 w-4",
            checked ? (compact ? "translate-x-3.5" : "translate-x-6") : (compact ? "translate-x-0.5" : "translate-x-1"),
            checked ? (compact && !signal ? "bg-text-inverse" : "bg-neutral-950") : "bg-text-main",
          )}
        />
      </button>
    </label>
  );
}
