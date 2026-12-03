"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cx } from "./cx";

export type TermTone = "default" | "ok" | "warn" | "err" | "muted" | "accent";

const TONE: Record<TermTone, string> = {
  default: "text-[#E5E5E5]",
  ok: "text-[#B8F23A]",
  warn: "text-[#FFE135]",
  err: "text-[#FF4433]",
  muted: "text-[#8C8C8C]",
  accent: "text-[#FF6A1A]",
};

export function TerminalWindow({
  title = "carlos@cerebral: ~",
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={cx("overflow-hidden rounded-card border border-white/10 bg-[#070707] font-term text-[#E5E5E5] shadow-menu", className)}>
      <div className="flex h-9 items-center gap-2 border-b border-white/[0.06] px-4">
        <span className="h-2 w-2 rounded-full bg-white/15" />
        <span className="h-2 w-2 rounded-full bg-white/15" />
        <span className="h-2 w-2 rounded-full bg-white/15" />
        <span className="ml-2 truncate text-[11px] text-[#8C8C8C]">{title}</span>
      </div>
      <div className={cx("px-4 py-4 text-xs leading-relaxed", bodyClassName)}>{children}</div>
    </div>
  );
}

export function TermLine({
  prompt,
  tone = "default",
  children,
  className,
}: {
  prompt?: ReactNode;
  tone?: TermTone;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("whitespace-pre-wrap break-words", TONE[tone], className)}>
      {prompt !== undefined && <span className="mr-2 text-[#8C8C8C]">{prompt}</span>}
      {children}
    </div>
  );
}

export function Cursor({ className }: { className?: string }) {
  return <span className={cx("ml-0.5 inline-block h-3.5 w-[7px] translate-y-[2px] bg-[#B8F23A] cursor-blink", className)} />;
}

export function TypeLines({
  lines,
  interval = 110,
  onDone,
}: {
  lines: { text: string; tone?: TermTone; prompt?: string }[];
  interval?: number;
  onDone?: () => void;
}) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = setInterval(() => {
      setN((v) => {
        if (v >= lines.length) { clearInterval(id); onDone?.(); return v; }
        return v + 1;
      });
    }, interval);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines.length, interval]);
  return (
    <>
      {lines.slice(0, n).map((l, i) => (
        <TermLine key={i} tone={l.tone} prompt={l.prompt}>{l.text}</TermLine>
      ))}
      {n < lines.length && <Cursor />}
    </>
  );
}

export function TerminalLoader({ label = "cargando", className }: { label?: string; className?: string }) {
  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % frames.length), 80);
    return () => clearInterval(id);
  }, [frames.length]);
  return (
    <div className={cx("inline-flex items-center gap-2 font-term text-xs text-text-muted", className)}>
      <span className="text-[#B8F23A]">{frames[i]}</span>
      <span>{label}</span>
      <span className="cursor-blink">_</span>
    </div>
  );
}
