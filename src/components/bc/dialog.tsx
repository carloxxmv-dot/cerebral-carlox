"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "./button";
import { cx } from "./cx";


type Req =
  | { kind: "prompt"; title: string; message?: string; defaultValue?: string; placeholder?: string; confirmLabel?: string; resolve: (v: string | null) => void }
  | { kind: "confirm"; title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean; resolve: (v: boolean) => void }
  | { kind: "alert"; title: string; message?: string; resolve: () => void }
  | { kind: "choice"; title: string; message?: string; options: ChoiceOption[]; resolve: (v: string | null) => void };

export interface ChoiceOption { value: string; label: string }

type Listener = (r: Req) => void;
let listener: Listener | null = null;
const queue: Req[] = [];

function push(r: Req) {
  if (listener) listener(r);
  else queue.push(r);
}

export function askText(o: { title: string; message?: string; defaultValue?: string; placeholder?: string; confirmLabel?: string }) {
  return new Promise<string | null>((resolve) => push({ kind: "prompt", ...o, resolve }));
}
export function askConfirm(o: { title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean }) {
  return new Promise<boolean>((resolve) => push({ kind: "confirm", ...o, resolve }));
}
export function askChoice(o: { title: string; message?: string; options: ChoiceOption[] }) {
  return new Promise<string | null>((resolve) => push({ kind: "choice", ...o, resolve }));
}
export function showAlert(o: { title: string; message?: string }) {
  return new Promise<void>((resolve) => push({ kind: "alert", ...o, resolve }));
}

export function DialogHost() {
  const [items, setItems] = useState<Req[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    listener = (r) => setItems((prev) => [...prev, r]);
    if (queue.length) {
      const pending = queue.splice(0);
      setItems((prev) => [...prev, ...pending]);
    }
    return () => { listener = null; };
  }, []);

  const current = items[0];
  const close = () => setItems((prev) => prev.slice(1));

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {current && <DialogView key={items.length + current.title} req={current} onDone={close} />}
    </AnimatePresence>,
    document.body,
  );
}

function DialogView({ req, onDone }: { req: Req; onDone: () => void }) {
  const [value, setValue] = useState(req.kind === "prompt" ? req.defaultValue ?? "" : "");
  const inputRef = useRef<HTMLInputElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  const settled = useRef(false);

  const finish = (ok: boolean) => {
    if (settled.current) return;
    settled.current = true;
    if (req.kind === "prompt") req.resolve(ok ? value : null);
    else if (req.kind === "confirm") req.resolve(ok);
    else if (req.kind === "choice") req.resolve(ok ? req.options[req.options.length - 1]?.value ?? null : null);
    else req.resolve();
    onDone();
  };

  useEffect(() => {
    if (req.kind === "prompt") {
      inputRef.current?.focus();
      inputRef.current?.select();
    } else okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finish(false); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const danger = req.kind === "confirm" && req.danger;
  const okLabel =
    req.kind === "alert" ? "Entendido" : req.kind === "choice" ? req.options[req.options.length - 1]?.label ?? "Aceptar" : req.confirmLabel ?? (req.kind === "prompt" ? "Guardar" : danger ? "Borrar" : "Aceptar");

  return (
    <motion.div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 p-4 "
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) finish(false); }}
    >
      <motion.form
        role="dialog"
        aria-modal="true"
        aria-label={req.title}
        onSubmit={(e) => { e.preventDefault(); finish(true); }}
        className="w-full max-w-[400px] rounded-card border border-border-dark bg-bg-elevated p-5 text-text-main shadow-menu"
        initial={{ opacity: 0, scale: 0.97, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 4 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] }}
      >
        <h2 className="text-[15px] font-semibold leading-snug">{req.title}</h2>
        {req.message && <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-text-muted">{req.message}</p>}
        {req.kind === "prompt" && (
          <input
            ref={inputRef}
            value={value}
            placeholder={req.placeholder}
            onChange={(e) => setValue(e.target.value)}
            className="mt-4 h-10 w-full rounded-control border border-border-dark bg-bg-primary px-3 text-[15px] text-text-main outline-none transition placeholder:text-text-light focus:border-border-strong sm:text-sm"
          />
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {req.kind !== "alert" && (
            <Button type="button" variant="ghost" onClick={() => finish(false)}>
              {req.kind === "confirm" && req.cancelLabel ? req.cancelLabel : "Cancelar"}
            </Button>
          )}
          {req.kind === "choice" && req.options.slice(0, -1).map((o) => (
            <Button key={o.value} type="button" variant="secondary" onClick={() => {
              if (settled.current) return;
              settled.current = true; req.resolve(o.value); onDone();
            }}>{o.label}</Button>
          ))}
          <Button
            ref={okRef}
            type="submit"
            variant={danger ? "danger" : "primary"}
            disabled={req.kind === "prompt" && !value.trim()}
            className={cx(danger && "min-w-[84px]")}
          >
            {okLabel}
          </Button>
        </div>
      </motion.form>
    </motion.div>
  );
}
