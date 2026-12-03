import { Extension, Node, mergeAttributes, type Editor } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export const MAX_INDENT = 8;
const INDENT_MM = 12.7;

export const FontSize = Extension.create({
  name: "fontSize",
  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (el) => (el as HTMLElement).style.fontSize || null,
            renderHTML: (attrs) => (attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {}),
          },
        },
      },
    ];
  },
});

export const BlockAttrs = Extension.create({
  name: "blockAttrs",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (el) => (el as HTMLElement).style.lineHeight || null,
            renderHTML: (attrs) => (attrs.lineHeight ? { style: `line-height: ${attrs.lineHeight}` } : {}),
          },
          indent: {
            default: 0,
            parseHTML: (el) => {
              const n = parseInt((el as HTMLElement).getAttribute("data-indent") || "0", 10);
              return Number.isFinite(n) ? Math.min(MAX_INDENT, Math.max(0, n)) : 0;
            },
            renderHTML: (attrs) =>
              attrs.indent ? { "data-indent": attrs.indent, style: `margin-left: ${(attrs.indent * INDENT_MM).toFixed(1)}mm` } : {},
          },
        },
      },
      {
        types: ["paragraph"],
        attributes: {
          kind: {
            default: null,
            parseHTML: (el) => {
              const k = (el as HTMLElement).getAttribute("data-kind");
              return k === "title" || k === "subtitle" ? k : null;
            },
            renderHTML: (attrs) => (attrs.kind ? { "data-kind": attrs.kind } : {}),
          },
        },
      },
    ];
  },
});

export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,
  parseHTML() {
    return [{ tag: "div[data-page-break]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-page-break": "", class: "doc-page-break" })];
  },
});

export function insertPageBreak(editor: Editor) {
  editor.chain().focus().insertContent({ type: "pageBreak" }).run();
  const { doc } = editor.state;
  if (doc.lastChild?.type.name === "pageBreak") {
    editor.chain().insertContentAt(doc.content.size, { type: "paragraph" }).focus("end").run();
  }
}

export function changeIndent(editor: Editor, delta: 1 | -1): boolean {
  for (const item of ["listItem", "taskItem"]) {
    if (editor.isActive(item)) {
      const chain = editor.chain().focus();
      return delta > 0 ? chain.sinkListItem(item).run() : chain.liftListItem(item).run();
    }
  }
  const { state } = editor;
  const { from, to } = state.selection;
  let tr = state.tr;
  let changed = false;
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name === "paragraph" || node.type.name === "heading") {
      const cur = (node.attrs.indent as number) || 0;
      const next = Math.min(MAX_INDENT, Math.max(0, cur + delta));
      if (next !== cur) {
        tr = tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
        changed = true;
      }
      return false;
    }
    return true;
  });
  if (changed) editor.view.dispatch(tr);
  editor.commands.focus();
  return changed;
}

export function clearFormatting(editor: Editor) {
  const c = editor.chain().focus().unsetAllMarks().unsetTextAlign();
  if (editor.isActive("heading") || editor.isActive("codeBlock")) c.setParagraph();
  c.updateAttributes("paragraph", { kind: null, lineHeight: null, indent: 0 }).run();
}

export const DocShortcuts = Extension.create<{ onLink: () => void }>({
  name: "docShortcuts",
  priority: 1000,
  addOptions() {
    return { onLink: () => {} };
  },
  addKeyboardShortcuts() {
    const tab = (delta: 1 | -1) => () => {
      const ed = this.editor;
      if (ed.isActive("table") || ed.isActive("codeBlock")) return false;
      changeIndent(ed, delta);
      return true;
    };
    return {
      "Mod-k": () => { this.options.onLink(); return true; },
      "Mod-Enter": () => { insertPageBreak(this.editor); return true; },
      "Mod-\\": () => { clearFormatting(this.editor); return true; },
      Tab: tab(1),
      "Shift-Tab": tab(-1),
      "Mod-]": tab(1),
      "Mod-[": tab(-1),
    };
  },
});


const fontPreviewKey = new PluginKey<string | null>("fontPreview");

export const FontPreview = Extension.create({
  name: "fontPreview",
  addProseMirrorPlugins() {
    return [
      new Plugin<string | null>({
        key: fontPreviewKey,
        state: {
          init: () => null,
          apply: (tr, prev) => {
            const meta = tr.getMeta(fontPreviewKey);
            return meta === undefined ? prev : (meta as string | null);
          },
        },
        props: {
          decorations(state) {
            const font = fontPreviewKey.getState(state);
            if (!font) return null;
            const { from, to, empty, $from } = state.selection;
            const start = empty ? $from.start() : from;
            const end = empty ? $from.end() : to;
            if (end <= start) return null;
            return DecorationSet.create(state.doc, [
              Decoration.inline(start, end, { style: `font-family: ${font}` }),
            ]);
          },
        },
      }),
    ];
  },
});

export function previewFont(editor: Editor, css: string | null) {
  if (editor.isDestroyed) return;
  const current = fontPreviewKey.getState(editor.state);
  if (current === css) return;
  editor.view.dispatch(editor.state.tr.setMeta(fontPreviewKey, css).setMeta("addToHistory", false));
}
