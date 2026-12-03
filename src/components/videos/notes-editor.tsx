"use client";

import { forwardRef, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Highlight from "@tiptap/extension-highlight";
import { Bold, Italic, Underline as UnderlineIcon, Highlighter, List, ListOrdered, ListTodo, Quote, Code2, Link2, Undo2, Redo2 } from "lucide-react";
import { Button, Input, cx } from "@/components/bc";
import { validNoteHref, videoClock, type VideoNoteNode } from "@/lib/videos/local";
import "./notes-editor.css";

export interface NotesEditorHandle { addMark: (seconds: number) => void }

export const NotesEditor = forwardRef<NotesEditorHandle, {
  initial: VideoNoteNode;
  onChange: (doc: VideoNoteNode, text: string) => void;
  onSeek: (seconds: number) => void;
}>(function NotesEditor({ initial, onChange, onSeek }, ref) {
  const callbacks = useRef({ onChange, onSeek });
  callbacks.current = { onChange, onSeek };
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [, force] = useState(0);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }), Underline, Highlight,
      TaskList, TaskItem.configure({ nested: true }),
      Link.configure({ openOnClick: false, autolink: true, isAllowedUri: validNoteHref, HTMLAttributes: { target: null, rel: "noopener noreferrer" } }),
      Placeholder.configure({ placeholder: "Escribe tus notas del vídeo…" }),
    ],
    content: initial,
    editorProps: {
      attributes: { class: "cc-video-notes-doc", spellcheck: "true", "aria-label": "Notas del vídeo", role: "textbox", "aria-multiline": "true" },
      handleClick: (_view, _pos, event) => {
        const href = (event.target as HTMLElement).closest("a")?.getAttribute("href") ?? "";
        const match = href.match(/^#t=(\d+)$/);
        if (match) { event.preventDefault(); callbacks.current.onSeek(Number(match[1])); return true; }
        if ((event.metaKey || event.ctrlKey) && validNoteHref(href)) { window.open(href, "_blank", "noopener,noreferrer"); return true; }
        return false;
      },
      handleKeyDown: (_view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
          event.preventDefault();
          setLinkOpen(true);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: current }) => {
      callbacks.current.onChange(current.getJSON() as VideoNoteNode, current.getText({ blockSeparator: "\n" }));
      force((value) => value + 1);
    },
    onSelectionUpdate: () => force((value) => value + 1),
  });

  useImperativeHandle(ref, () => ({
    addMark: (seconds) => {
      if (!editor) return;
      const time = Math.max(0, Math.floor(seconds));
      const stamp = [{ type: "text", text: videoClock(time), marks: [{ type: "link", attrs: { href: `#t=${time}` } }] }, { type: "text", text: " " }];
      if (editor.state.doc.lastChild?.type.name === "paragraph" && editor.state.doc.lastChild.content.size === 0) {
        editor.chain().focus("end").insertContent(stamp).unsetLink().scrollIntoView().run();
      } else editor.chain().insertContentAt(editor.state.doc.content.size, { type: "paragraph", content: stamp }).focus("end").unsetLink().scrollIntoView().run();
    },
  }), [editor]);

  if (!editor) return <p role="status" className="p-panel text-text-muted">Cargando notas…</p>;
  const chain = () => editor.chain().focus();
  const applyLink = () => {
    const trimmed = linkValue.trim();
    if (!trimmed) { chain().extendMarkRange("link").unsetLink().run(); setLinkOpen(false); return; }
    const href = /^[a-z]+:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    if (!validNoteHref(href)) { setLinkError("Usa un enlace HTTP o HTTPS válido."); return; }
    if (editor.state.selection.empty && !editor.isActive("link")) chain().insertContent({ type: "text", text: trimmed, marks: [{ type: "link", attrs: { href } }] }).run();
    else chain().extendMarkRange("link").setLink({ href }).run();
    setLinkOpen(false);
    setLinkError(null);
  };

  return <div className="cc-video-notes min-w-0">
    <div role="toolbar" aria-label="Formato de las notas" className="flex flex-wrap gap-1 border-b border-border py-2">
      <Tool label="Título" active={editor.isActive("heading", { level: 1 })} onClick={() => chain().toggleHeading({ level: 1 }).run()}>H1</Tool>
      <Tool label="Subtítulo" active={editor.isActive("heading", { level: 2 })} onClick={() => chain().toggleHeading({ level: 2 }).run()}>H2</Tool>
      <Tool label="Apartado" active={editor.isActive("heading", { level: 3 })} onClick={() => chain().toggleHeading({ level: 3 }).run()}>H3</Tool>
      <Tool label="Negrita" active={editor.isActive("bold")} onClick={() => chain().toggleBold().run()}><Bold size={16} /></Tool>
      <Tool label="Cursiva" active={editor.isActive("italic")} onClick={() => chain().toggleItalic().run()}><Italic size={16} /></Tool>
      <Tool label="Subrayado" active={editor.isActive("underline")} onClick={() => chain().toggleUnderline().run()}><UnderlineIcon size={16} /></Tool>
      <Tool label="Resaltar" active={editor.isActive("highlight")} onClick={() => chain().toggleHighlight().run()}><Highlighter size={16} /></Tool>
      <Tool label="Lista" active={editor.isActive("bulletList")} onClick={() => chain().toggleBulletList().run()}><List size={16} /></Tool>
      <Tool label="Lista numerada" active={editor.isActive("orderedList")} onClick={() => chain().toggleOrderedList().run()}><ListOrdered size={16} /></Tool>
      <Tool label="Lista de tareas" active={editor.isActive("taskList")} onClick={() => chain().toggleTaskList().run()}><ListTodo size={16} /></Tool>
      <Tool label="Cita" active={editor.isActive("blockquote")} onClick={() => chain().toggleBlockquote().run()}><Quote size={16} /></Tool>
      <Tool label="Código" active={editor.isActive("codeBlock")} onClick={() => chain().toggleCodeBlock().run()}><Code2 size={16} /></Tool>
      <Tool label="Enlace" active={editor.isActive("link")} onClick={() => { setLinkValue(String(editor.getAttributes("link").href ?? "")); setLinkError(null); setLinkOpen(!linkOpen); }}><Link2 size={16} /></Tool>
      <Tool label="Deshacer" onClick={() => chain().undo().run()}><Undo2 size={16} /></Tool>
      <Tool label="Rehacer" onClick={() => chain().redo().run()}><Redo2 size={16} /></Tool>
    </div>
    {linkOpen && <div className="space-y-2 border-b border-border py-3"><label htmlFor="notes-link" className="text-meta text-text-muted">Enlace</label><Input id="notes-link" value={linkValue} onChange={(event) => setLinkValue(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); applyLink(); } if (event.key === "Escape") setLinkOpen(false); }} autoFocus />{linkError && <p role="alert" className="text-ink-red">{linkError}</p>}<div className="flex flex-wrap gap-2"><Button onClick={applyLink}>Aplicar enlace</Button><Button onClick={() => { chain().extendMarkRange("link").unsetLink().run(); setLinkOpen(false); }}>Quitar enlace</Button><Button variant="ghost" onClick={() => setLinkOpen(false)}>Cancelar</Button></div></div>}
    <EditorContent editor={editor} />
  </div>;
});

function Tool({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" title={label} aria-label={label} aria-pressed={Boolean(active)} onMouseDown={(event) => event.preventDefault()} onClick={onClick} className={cx("touch-target flex min-h-8 min-w-8 items-center justify-center rounded-button border border-transparent px-2 text-control focus-visible:border-border-strong", active ? "bg-bg-inverse text-text-inverse" : "text-text-muted hover:bg-bg-tertiary")}>{children}</button>;
}
