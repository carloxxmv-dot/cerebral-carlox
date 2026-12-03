"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode, type Ref } from "react";
import type { Editor } from "@tiptap/react";
import { cx } from "@/components/bc";
import { MenuItem, MenuLabel, MenuSeparator, Popover } from "./popover";
import {
  BLOCK_STYLES, DEEP, DEFAULT_FONT, DEFAULT_LINE_HEIGHT, DOC_FONTS, FONT_SIZES, LINE_HEIGHTS, MAX_SIZE, MIN_SIZE,
  NEUTRALS, PASTELS, SIGNALS, ZOOMS, fontFromCss, type BlockStyle,
} from "./constants";
import { changeIndent, clearFormatting, insertPageBreak, previewFont } from "./extensions";
import { compressImage } from "./image";


export function currentBlockStyle(ed: Editor): BlockStyle {
  if (ed.isActive("codeBlock")) return "code";
  if (ed.isActive("heading", { level: 1 })) return "h1";
  if (ed.isActive("heading", { level: 2 })) return "h2";
  if (ed.isActive("heading", { level: 3 })) return "h3";
  if (ed.isActive("paragraph", { kind: "title" })) return "title";
  if (ed.isActive("paragraph", { kind: "subtitle" })) return "subtitle";
  if (ed.isActive("blockquote")) return "quote";
  return "normal";
}

export function applyBlockStyle(ed: Editor, s: BlockStyle) {
  const c = ed.chain().focus();
  if (s !== "quote" && ed.isActive("blockquote")) c.lift("blockquote");
  switch (s) {
    case "normal":
    case "title":
    case "subtitle":
      c.setParagraph().updateAttributes("paragraph", { kind: s === "normal" ? null : s });
      break;
    case "h1": c.setHeading({ level: 1 }); break;
    case "h2": c.setHeading({ level: 2 }); break;
    case "h3": c.setHeading({ level: 3 }); break;
    case "quote":
      c.setParagraph().updateAttributes("paragraph", { kind: null });
      if (!ed.isActive("blockquote")) c.setBlockquote();
      break;
    case "code": c.setCodeBlock(); break;
  }
  c.run();
}

function currentFontSize(ed: Editor): number {
  const raw = ed.getAttributes("textStyle").fontSize as string | undefined;
  if (raw) {
    const n = parseFloat(raw);
    if (Number.isFinite(n)) return /px$/.test(raw) ? Math.round(n * 0.75 * 2) / 2 : n;
  }
  return BLOCK_STYLES.find((b) => b.value === currentBlockStyle(ed))?.size ?? 11;
}

function setFontSize(ed: Editor, pt: number) {
  const v = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(pt * 2) / 2));
  ed.chain().focus().setMark("textStyle", { fontSize: `${v}pt` }).run();
}

function currentLineHeight(ed: Editor): string {
  return (ed.getAttributes("paragraph").lineHeight as string) || (ed.getAttributes("heading").lineHeight as string) || DEFAULT_LINE_HEIGHT;
}

function normalizeUrl(raw: string): string {
  const v = raw.trim();
  if (!v) return "";
  if (/^(https?:|mailto:|tel:|#|\/)/i.test(v)) return v;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `mailto:${v}`;
  return `https://${v}`;
}


const TOUCH = "[@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-w-11";

function ToolButton({
  label, onClick, active, disabled, children, className, buttonRef, shortcut,
}: {
  label: string; onClick: () => void; active?: boolean; disabled?: boolean; children: ReactNode;
  className?: string; buttonRef?: Ref<HTMLButtonElement>; shortcut?: string;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cx(
        "inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-[9px] px-1.5 text-control transition-colors",
        "disabled:pointer-events-none disabled:opacity-30",
        active ? "bg-bg-inverse text-text-inverse" : "text-text-secondary hover:bg-bg-tertiary hover:text-text-main",
        TOUCH,
        className,
      )}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border-dark" />;
}

function Chevron() {
  return (
    <svg width="10" height="10" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="shrink-0 opacity-60">
      <path d="m6 8 4 4 4-4" />
    </svg>
  );
}

function SelectTrigger({
  label, children, buttonRef, onClick, width, open,
}: { label: string; children: ReactNode; buttonRef: Ref<HTMLButtonElement>; onClick: () => void; width: string; open: boolean }) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      title={label}
      aria-haspopup="menu"
      aria-expanded={open}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cx(
        "inline-flex h-8 shrink-0 items-center justify-between gap-1.5 rounded-[9px] px-2 text-control transition-colors",
        open ? "bg-bg-tertiary text-text-main" : "text-text-secondary hover:bg-bg-tertiary hover:text-text-main",
        TOUCH,
        width,
      )}
    >
      <span className="min-w-0 truncate">{children}</span>
      <Chevron />
    </button>
  );
}

const I = ({ d, size = 16, children }: { d?: string; size?: number; children?: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d ? <path d={d} /> : children}
  </svg>
);
const IcUndo = () => <I d="M7.5 5.5 4 9l3.5 3.5M4 9h8a4 4 0 0 1 0 8H9" />;
const IcRedo = () => <I d="M12.5 5.5 16 9l-3.5 3.5M16 9H8a4 4 0 0 0 0 8h3" />;
const IcAlignL = () => <I d="M3.5 5h13M3.5 8.5h8M3.5 12h13M3.5 15.5h8" />;
const IcAlignC = () => <I d="M3.5 5h13M6 8.5h8M3.5 12h13M6 15.5h8" />;
const IcAlignR = () => <I d="M3.5 5h13M8.5 8.5h8M3.5 12h13M8.5 15.5h8" />;
const IcAlignJ = () => <I d="M3.5 5h13M3.5 8.5h13M3.5 12h13M3.5 15.5h13" />;
const IcBullets = () => (
  <I><circle cx="4.5" cy="6" r=".9" fill="currentColor" /><circle cx="4.5" cy="10" r=".9" fill="currentColor" /><circle cx="4.5" cy="14" r=".9" fill="currentColor" /><path d="M8 6h8.5M8 10h8.5M8 14h8.5" /></I>
);
const IcNumbers = () => (
  <I><path d="M3.6 4.6 4.6 4v3.6M3.6 7.6h2M3.5 11.4c.2-.5.6-.8 1.1-.8.6 0 1 .4 1 .9 0 .8-2.1 1.4-2.1 2.4h2.2M8.5 6h8M8.5 10h8M8.5 14h8" /></I>
);
const IcChecklist = () => <I d="m3.5 6 1.3 1.3L7.3 4.8M3.5 12.5l1.3 1.3 2.5-2.5M9.5 6.2h7M9.5 12.7h7" />;
const IcOutdent = () => <I d="M3.5 5h13M9.5 8.5h7M9.5 12h7M3.5 15.5h13M6.5 8.3 4 10.2l2.5 1.9" />;
const IcIndent = () => <I d="M3.5 5h13M9.5 8.5h7M9.5 12h7M3.5 15.5h13M4 8.3l2.5 1.9L4 12.1" />;
const IcLink = () => <I d="M8.6 11.4a3 3 0 0 0 4.3 0l2.4-2.4a3 3 0 0 0-4.3-4.3l-.9.9M11.4 8.6a3 3 0 0 0-4.3 0L4.7 11a3 3 0 0 0 4.3 4.3l.9-.9" />;
const IcImage = () => <I><rect x="3" y="4" width="14" height="12" rx="2" /><circle cx="7.5" cy="8.3" r="1.3" /><path d="m3.5 14 4-3.6 3 2.6 2.2-1.8L16.5 14" /></I>;
const IcTable = () => <I><rect x="3" y="4" width="14" height="12" rx="1.6" /><path d="M3 8h14M3 12h14M8 4v12M12.5 4v12" /></I>;
const IcHr = () => <I d="M3 10h14M6 6.5h8M6 13.5h8" />;
const IcPageBreak = () => <I d="M5 3.5v4h10v-4M5 16.5v-4h10v4M2.5 10h2M7.5 10h2M12.5 10h2M17.5 10h0" />;
const IcClear = () => <I d="M5 4.5h10M10 4.5 7.5 15.5M4 16.5h6M12.5 11.5l4 4M16.5 11.5l-4 4" />;
const IcLineHeight = () => <I d="M9 5h8M9 10h8M9 15h8M4.5 4v12M2.8 6 4.5 4l1.7 2M2.8 14l1.7 2 1.7-2" />;
const IcMinus = () => <I d="M5.5 10h9" size={14} />;
const IcPlus = () => <I d="M10 5.5v9M5.5 10h9" size={14} />;

function ColorPanel({
  value, onPick, onReset, resetLabel, highlight,
}: { value: string | null; onPick: (hex: string) => void; onReset: () => void; resetLabel: string; highlight?: boolean }) {
  const [hex, setHex] = useState(value && /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : highlight ? "#FFE135" : "#000000");
  const valid = /^#[0-9a-f]{6}$/i.test(hex);
  const rows = highlight ? [PASTELS, SIGNALS.map((s) => s.hex), NEUTRALS.slice(4)] : [NEUTRALS, SIGNALS.map((s) => s.hex), DEEP];
  const swatch = (c: string) => {
    const on = value?.toLowerCase() === c.toLowerCase();
    const label = SIGNALS.find((s) => s.hex === c)?.label ?? c;
    return (
      <button
        key={c}
        type="button"
        aria-label={label}
        title={label}
        onClick={() => onPick(c)}
        className={cx(
          "h-6 w-6 rounded-full border transition-transform hover:scale-110 [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:w-8",
          on ? "border-text-main ring-2 ring-text-main ring-offset-1 ring-offset-bg-elevated" : "border-black/10 dark:border-white/15",
        )}
        style={{ background: c }}
      />
    );
  };
  return (
    <div className="w-[272px] p-1.5">
      <button
        type="button"
        onClick={onReset}
        className="mb-2 flex w-full items-center gap-2 rounded-[10px] px-2 py-1.5 text-left text-control text-text-secondary hover:bg-bg-tertiary hover:text-text-main [@media(pointer:coarse)]:min-h-11"
      >
        <span className="relative h-5 w-5 rounded-full border border-border-strong">
          <span className="absolute left-1/2 top-[-2px] h-[22px] w-px -translate-x-1/2 rotate-45 bg-sig-red" />
        </span>
        {resetLabel}
      </button>
      <div className="flex flex-col gap-1.5">
        {rows.map((row, i) => (
          <div key={i} className="flex flex-wrap gap-1.5">{row.map(swatch)}</div>
        ))}
      </div>
      <MenuSeparator />
      <div className="flex items-center gap-2 px-1 pt-1">
        <label className="relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-full border border-border-strong" title="Elegir color personalizado">
          <span className="absolute inset-0" style={{ background: valid ? hex : "transparent" }} />
          <input
            type="color"
            value={valid ? hex : "#000000"}
            onChange={(e) => setHex(e.target.value.toUpperCase())}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Selector de color personalizado"
          />
        </label>
        <input
          value={hex}
          onChange={(e) => setHex(e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`)}
          onKeyDown={(e) => { if (e.key === "Enter" && valid) { e.preventDefault(); onPick(hex); } }}
          maxLength={7}
          spellCheck={false}
          aria-label="Color hexadecimal"
          className="h-8 min-w-0 flex-1 rounded-control border border-border-dark bg-field px-2.5 font-term text-[12px] uppercase text-text-main outline-none focus:border-border-strong max-sm:text-[16px]"
        />
        <button
          type="button"
          disabled={!valid}
          onClick={() => onPick(hex)}
          className="h-8 shrink-0 rounded-full bg-bg-inverse px-3 text-xs font-medium text-text-inverse disabled:opacity-40"
        >
          Aplicar
        </button>
      </div>
    </div>
  );
}


type Menu = null | "zoom" | "style" | "font" | "size" | "color" | "highlight" | "link" | "image" | "table" | "spacing";

export function DocToolbar({
  editor, zoom, effectiveZoom, onZoom, linkRequest,
}: { editor: Editor; zoom: number; effectiveZoom?: number; onZoom: (z: number) => void; linkRequest: number }) {
  const [menu, setMenu] = useState<Menu>(null);
  const close = () => setMenu(null);
  const toggle = (m: Menu) => setMenu((cur) => (cur === m ? null : m));

  const refs = {
    zoom: useRef<HTMLButtonElement>(null),
    style: useRef<HTMLButtonElement>(null),
    font: useRef<HTMLButtonElement>(null),
    size: useRef<HTMLInputElement>(null),
    color: useRef<HTMLButtonElement>(null),
    highlight: useRef<HTMLButtonElement>(null),
    link: useRef<HTMLButtonElement>(null),
    image: useRef<HTMLButtonElement>(null),
    table: useRef<HTMLButtonElement>(null),
    spacing: useRef<HTMLButtonElement>(null),
  };
  const fileRef = useRef<HTMLInputElement>(null);

  const style = currentBlockStyle(editor);
  const styleDef = BLOCK_STYLES.find((b) => b.value === style)!;
  const font = fontFromCss(editor.getAttributes("textStyle").fontFamily as string | undefined);
  const size = currentFontSize(editor);
  const color = (editor.getAttributes("textStyle").color as string | undefined) ?? null;
  const hl = (editor.getAttributes("highlight").color as string | undefined) ?? null;
  const lh = currentLineHeight(editor);

  const [sizeDraft, setSizeDraft] = useState<string | null>(null);

  const [url, setUrl] = useState("");
  const openLink = () => {
    setUrl((editor.getAttributes("link").href as string | undefined) ?? "");
    setMenu("link");
  };
  const lastReq = useRef(linkRequest);
  useEffect(() => {
    if (linkRequest !== lastReq.current) { lastReq.current = linkRequest; openLink(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkRequest]);
  const applyLink = () => {
    const href = normalizeUrl(url);
    if (!href) { editor.chain().focus().extendMarkRange("link").unsetLink().run(); close(); return; }
    const { empty } = editor.state.selection;
    if (empty && !editor.isActive("link")) {
      editor.chain().focus().insertContent({ type: "text", text: url.trim(), marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
    close();
  };

  const [imgUrl, setImgUrl] = useState("");
  const [imgBusy, setImgBusy] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImgBusy(true);
    setImgError(null);
    try {
      const src = await compressImage(file);
      editor.chain().focus().setImage({ src, alt: file.name.replace(/\.[^.]+$/, "") }).run();
      close();
    } catch (err) {
      setImgError(err instanceof Error ? err.message : "No se pudo insertar la imagen.");
    }
    setImgBusy(false);
  };

  const can = editor.can();
  const inTable = editor.isActive("table");

  return (
    <div className="cc-doc-chrome border-b border-border bg-bg-sidebar">
      <div
        role="toolbar"
        aria-label="Formato"
        className="flex items-center gap-0.5 overflow-x-auto px-2 py-1.5 scrollbar-none sm:px-3"
        style={{ scrollbarWidth: "none" }}
      >
        <ToolButton label="Deshacer" shortcut="⌘Z" onClick={() => editor.chain().focus().undo().run()} disabled={!can.undo()}><IcUndo /></ToolButton>
        <ToolButton label="Rehacer" shortcut="⇧⌘Z" onClick={() => editor.chain().focus().redo().run()} disabled={!can.redo()}><IcRedo /></ToolButton>
        <Sep />

        <SelectTrigger label="Zoom" buttonRef={refs.zoom} onClick={() => toggle("zoom")} width="w-[80px]" open={menu === "zoom"}>
          <span className="font-mono">{effectiveZoom ?? zoom}%</span>
        </SelectTrigger>
        <Popover anchor={refs.zoom} open={menu === "zoom"} onClose={close} className="w-36">
          {ZOOMS.map((z) => (
            <MenuItem key={z} active={z === zoom} onSelect={() => { onZoom(z); close(); }}><span className="font-mono">{z}%</span></MenuItem>
          ))}
        </Popover>
        <Sep />

        <SelectTrigger label="Estilo de párrafo" buttonRef={refs.style} onClick={() => toggle("style")} width="w-[132px]" open={menu === "style"}>
          {styleDef.label}
        </SelectTrigger>
        <Popover anchor={refs.style} open={menu === "style"} onClose={close} className="w-64">
          {BLOCK_STYLES.map((b) => (
            <MenuItem
              key={b.value}
              active={b.value === style}
              onSelect={() => { applyBlockStyle(editor, b.value); close(); }}
              style={b.preview}
              trailing={b.value.startsWith("h") ? <span className="font-term text-[10px] text-text-light">⌘⌥{b.value.slice(1)}</span> : undefined}
            >
              {b.label}
            </MenuItem>
          ))}
        </Popover>
        <Sep />

        <SelectTrigger label="Fuente" buttonRef={refs.font} onClick={() => toggle("font")} width="w-[132px]" open={menu === "font"}>
          <span style={{ fontFamily: font.css }}>{font.label}</span>
        </SelectTrigger>
        <Popover anchor={refs.font} open={menu === "font"} onClose={() => { previewFont(editor, null); close(); }} className="w-60">
          {DOC_FONTS.map((f) => (
            <MenuItem
              key={f.key}
              active={f.key === font.key}
              style={{ fontFamily: f.css, fontSize: 15 }}
              onHover={() => previewFont(editor, f.css)}
              onLeave={() => previewFont(editor, null)}
              onSelect={() => {
                previewFont(editor, null);
                if (f.key === DEFAULT_FONT.key) editor.chain().focus().unsetFontFamily().run();
                else editor.chain().focus().setFontFamily(f.css).run();
                close();
              }}
            >
              {f.label}
            </MenuItem>
          ))}
        </Popover>
        <Sep />

        <ToolButton label="Reducir tamaño" onClick={() => setFontSize(editor, Math.max(MIN_SIZE, size - 1))}><IcMinus /></ToolButton>
        <div className="relative shrink-0">
          <input
            aria-label="Tamaño de fuente (pt)"
            inputMode="decimal"
            value={sizeDraft ?? String(size)}
            onFocus={(e) => { setSizeDraft(String(size)); e.currentTarget.select(); setMenu("size"); }}
            onChange={(e) => setSizeDraft(e.target.value.replace(/[^\d.,]/g, ""))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const n = parseFloat((sizeDraft ?? "").replace(",", "."));
                if (Number.isFinite(n)) setFontSize(editor, n);
                setSizeDraft(null);
                close();
              } else if (e.key === "Escape") {
                setSizeDraft(null);
                close();
                editor.commands.focus();
              }
            }}
            onBlur={() => {
              setTimeout(() => setSizeDraft(null), 150);
            }}
            ref={refs.size}
            className={cx(
              "h-8 w-11 rounded-[9px] border border-border-dark bg-transparent text-center font-mono text-control text-text-main outline-none focus:border-border-strong max-sm:text-[16px]",
              "[@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-12",
            )}
          />
        </div>
        <Popover anchor={refs.size} open={menu === "size"} onClose={() => { close(); setSizeDraft(null); }} className="w-24">
          {FONT_SIZES.map((s) => (
            <MenuItem key={s} active={s === size} onSelect={() => { setFontSize(editor, s); setSizeDraft(null); close(); }}>
              <span className="font-mono">{s}</span>
            </MenuItem>
          ))}
        </Popover>
        <ToolButton label="Aumentar tamaño" onClick={() => setFontSize(editor, Math.min(MAX_SIZE, size + 1))}><IcPlus /></ToolButton>
        <Sep />

        <ToolButton label="Negrita" shortcut="⌘B" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
          <span className="w-4 text-center text-[15px] font-bold">B</span>
        </ToolButton>
        <ToolButton label="Cursiva" shortcut="⌘I" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <span className="w-4 text-center font-serif text-[15px] italic">I</span>
        </ToolButton>
        <ToolButton label="Subrayado" shortcut="⌘U" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}>
          <span className="w-4 text-center text-[15px] underline underline-offset-2">U</span>
        </ToolButton>
        <ToolButton label="Tachado" shortcut="⇧⌘S" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}>
          <span className="w-4 text-center text-[15px] line-through">S</span>
        </ToolButton>
        <ToolButton label="Subíndice" shortcut="⌘," active={editor.isActive("subscript")} onClick={() => editor.chain().focus().unsetSuperscript().toggleSubscript().run()}>
          <span className="text-[13px]">x<sub className="text-[9px]">2</sub></span>
        </ToolButton>
        <ToolButton label="Superíndice" shortcut="⌘." active={editor.isActive("superscript")} onClick={() => editor.chain().focus().unsetSubscript().toggleSuperscript().run()}>
          <span className="text-[13px]">x<sup className="text-[9px]">2</sup></span>
        </ToolButton>

        <ToolButton label="Color del texto" buttonRef={refs.color} active={menu === "color"} onClick={() => toggle("color")}>
          <span className="flex flex-col items-center leading-none">
            <span className="text-[14px] font-semibold">A</span>
            <span className="mt-[2px] h-[3px] w-4 rounded-full border border-black/20" style={{ background: color ?? "#000" }} />
          </span>
        </ToolButton>
        <Popover anchor={refs.color} open={menu === "color"} onClose={close}>
          <ColorPanel
            value={color}
            resetLabel="Automático (negro)"
            onPick={(c) => { editor.chain().focus().setColor(c).run(); close(); }}
            onReset={() => { editor.chain().focus().unsetColor().run(); close(); }}
          />
        </Popover>
        <ToolButton label="Color de resaltado" buttonRef={refs.highlight} active={menu === "highlight"} onClick={() => toggle("highlight")}>
          <span className="flex flex-col items-center leading-none">
            <I size={15} d="m6 12.5 6.8-6.8a1.4 1.4 0 0 1 2 0l.5.5a1.4 1.4 0 0 1 0 2L8.5 15H6Zm0 0-2 2.5h3" />
            <span className="mt-[1px] h-[3px] w-4 rounded-full border border-black/20" style={{ background: hl ?? "transparent" }} />
          </span>
        </ToolButton>
        <Popover anchor={refs.highlight} open={menu === "highlight"} onClose={close}>
          <ColorPanel
            highlight
            value={hl}
            resetLabel="Sin resaltado"
            onPick={(c) => { editor.chain().focus().setHighlight({ color: c }).run(); close(); }}
            onReset={() => { editor.chain().focus().unsetHighlight().run(); close(); }}
          />
        </Popover>
        <Sep />

        <ToolButton label="Enlace" shortcut="⌘K" buttonRef={refs.link} active={editor.isActive("link") || menu === "link"} onClick={() => (menu === "link" ? close() : openLink())}>
          <IcLink />
        </ToolButton>
        <Popover anchor={refs.link} open={menu === "link"} onClose={close} className="w-[320px]">
          <form
            className="flex flex-col gap-2 p-1.5"
            onSubmit={(e) => { e.preventDefault(); applyLink(); }}
          >
            <span className="font-term text-[10px] uppercase tracking-[0.16em] text-text-light">Enlace</span>
            <input
              autoFocus
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Pega o escribe un enlace"
              className="h-9 rounded-control border border-border-dark bg-field px-3 text-control text-text-main outline-none placeholder:text-text-light focus:border-border-strong max-sm:text-[16px] [@media(pointer:coarse)]:h-11"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1">
                {editor.isActive("link") && (
                  <>
                    <button
                      type="button"
                      onClick={() => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); close(); }}
                      className="h-8 rounded-full px-3 text-xs text-text-muted hover:bg-bg-tertiary hover:text-accent-red [@media(pointer:coarse)]:h-11"
                    >
                      Quitar
                    </button>
                    <a
                      href={(editor.getAttributes("link").href as string) || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center rounded-full px-3 text-xs text-text-muted hover:bg-bg-tertiary hover:text-text-main [@media(pointer:coarse)]:h-11"
                    >
                      Abrir ↗
                    </a>
                  </>
                )}
              </div>
              <button type="submit" className="h-8 rounded-full bg-bg-inverse px-4 text-xs font-medium text-text-inverse [@media(pointer:coarse)]:h-11">
                Aplicar
              </button>
            </div>
          </form>
        </Popover>

        <ToolButton label="Imagen" buttonRef={refs.image} active={menu === "image"} onClick={() => { setImgError(null); toggle("image"); }}>
          <IcImage />
        </ToolButton>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
        <Popover anchor={refs.image} open={menu === "image"} onClose={close} className="w-[320px]">
          <div className="flex flex-col gap-2 p-1.5">
            <button
              type="button"
              disabled={imgBusy}
              onClick={() => fileRef.current?.click()}
              className="flex h-9 items-center justify-center gap-2 rounded-full bg-bg-inverse text-xs font-medium text-text-inverse disabled:opacity-50 [@media(pointer:coarse)]:h-11"
            >
              {imgBusy ? "Optimizando imagen…" : "Subir desde el dispositivo"}
            </button>
            <p className="px-1 text-meta text-text-light">Se reduce a 1600 px y se comprime para que el documento siga siendo ligero.</p>
            <MenuSeparator />
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const src = normalizeUrl(imgUrl);
                if (!/^https?:\/\//i.test(src)) { setImgError("Pega una URL de imagen (https://…)."); return; }
                editor.chain().focus().setImage({ src }).run();
                setImgUrl("");
                close();
              }}
            >
              <input
                value={imgUrl}
                onChange={(e) => setImgUrl(e.target.value)}
                placeholder="o pega la URL de una imagen"
                className="h-9 min-w-0 flex-1 rounded-control border border-border-dark bg-field px-3 text-control text-text-main outline-none placeholder:text-text-light focus:border-border-strong max-sm:text-[16px] [@media(pointer:coarse)]:h-11"
              />
              <button type="submit" className="h-9 shrink-0 rounded-full border border-border-dark px-3 text-xs text-text-main hover:border-border-strong [@media(pointer:coarse)]:h-11">
                Insertar
              </button>
            </form>
            {imgError && <p className="px-1 text-meta text-accent-red" role="alert">{imgError}</p>}
          </div>
        </Popover>

        <ToolButton label="Tabla" buttonRef={refs.table} active={inTable || menu === "table"} onClick={() => toggle("table")}>
          <IcTable />
        </ToolButton>
        <Popover anchor={refs.table} open={menu === "table"} onClose={close} className="w-60">
          <MenuItem onSelect={() => { editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run(); close(); }}>
            Insertar tabla 3 × 3
          </MenuItem>
          <MenuSeparator />
          <MenuLabel>Tabla actual</MenuLabel>
          <MenuItem disabled={!can.addRowAfter()} onSelect={() => { editor.chain().focus().addRowAfter().run(); close(); }}>Añadir fila debajo</MenuItem>
          <MenuItem disabled={!can.addRowBefore()} onSelect={() => { editor.chain().focus().addRowBefore().run(); close(); }}>Añadir fila encima</MenuItem>
          <MenuItem disabled={!can.addColumnAfter()} onSelect={() => { editor.chain().focus().addColumnAfter().run(); close(); }}>Añadir columna a la derecha</MenuItem>
          <MenuItem disabled={!can.addColumnBefore()} onSelect={() => { editor.chain().focus().addColumnBefore().run(); close(); }}>Añadir columna a la izquierda</MenuItem>
          <MenuItem disabled={!can.toggleHeaderRow()} onSelect={() => { editor.chain().focus().toggleHeaderRow().run(); close(); }}>Fila de encabezado sí/no</MenuItem>
          <MenuSeparator />
          <MenuItem disabled={!can.deleteRow()} onSelect={() => { editor.chain().focus().deleteRow().run(); close(); }}>Eliminar fila</MenuItem>
          <MenuItem disabled={!can.deleteColumn()} onSelect={() => { editor.chain().focus().deleteColumn().run(); close(); }}>Eliminar columna</MenuItem>
          <MenuItem disabled={!can.deleteTable()} onSelect={() => { editor.chain().focus().deleteTable().run(); close(); }}>
            <span className="text-accent-red">Eliminar tabla</span>
          </MenuItem>
        </Popover>
        <Sep />

        <ToolButton label="Alinear a la izquierda" shortcut="⇧⌘L" active={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()}><IcAlignL /></ToolButton>
        <ToolButton label="Centrar" shortcut="⇧⌘E" active={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()}><IcAlignC /></ToolButton>
        <ToolButton label="Alinear a la derecha" shortcut="⇧⌘R" active={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()}><IcAlignR /></ToolButton>
        <ToolButton label="Justificar" shortcut="⇧⌘J" active={editor.isActive({ textAlign: "justify" })} onClick={() => editor.chain().focus().setTextAlign("justify").run()}><IcAlignJ /></ToolButton>

        <ToolButton label="Interlineado" buttonRef={refs.spacing} active={menu === "spacing"} onClick={() => toggle("spacing")}><IcLineHeight /></ToolButton>
        <Popover anchor={refs.spacing} open={menu === "spacing"} onClose={close} className="w-44">
          <MenuLabel>Interlineado</MenuLabel>
          {LINE_HEIGHTS.map((l) => (
            <MenuItem
              key={l.value}
              active={l.value === lh}
              onSelect={() => {
                const v = l.value === DEFAULT_LINE_HEIGHT ? null : l.value;
                editor.chain().focus().updateAttributes("paragraph", { lineHeight: v }).updateAttributes("heading", { lineHeight: v }).run();
                close();
              }}
            >
              {l.label}
            </MenuItem>
          ))}
        </Popover>
        <Sep />

        <ToolButton label="Lista con viñetas" shortcut="⇧⌘8" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}><IcBullets /></ToolButton>
        <ToolButton label="Lista numerada" shortcut="⇧⌘7" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}><IcNumbers /></ToolButton>
        <ToolButton label="Lista de tareas" shortcut="⇧⌘9" active={editor.isActive("taskList")} onClick={() => editor.chain().focus().toggleTaskList().run()}><IcChecklist /></ToolButton>
        <ToolButton label="Reducir sangría" shortcut="⌘[" onClick={() => changeIndent(editor, -1)}><IcOutdent /></ToolButton>
        <ToolButton label="Aumentar sangría" shortcut="⌘]" onClick={() => changeIndent(editor, 1)}><IcIndent /></ToolButton>
        <Sep />

        <ToolButton label="Línea horizontal" onClick={() => editor.chain().focus().setHorizontalRule().run()}><IcHr /></ToolButton>
        <ToolButton label="Salto de página" shortcut="⌘↵" onClick={() => insertPageBreak(editor)}><IcPageBreak /></ToolButton>
        <ToolButton label="Borrar formato" shortcut="⌘\" onClick={() => clearFormatting(editor)}><IcClear /></ToolButton>
        <span className="w-2 shrink-0" />
      </div>
    </div>
  );
}
