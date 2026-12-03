import type { DocContent } from "./store";

type JsonNode = {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: JsonNode[];
  content?: JsonNode[];
};
const blockTypes = new Set([
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "taskList",
  "blockquote",
  "codeBlock",
  "horizontalRule",
  "image",
  "table",
  "pageBreak",
]);
const nodeTypes = new Set([
  "doc",
  "text",
  "hardBreak",
  "listItem",
  "taskItem",
  "tableRow",
  "tableCell",
  "tableHeader",
  ...blockTypes,
]);
const markTypes = new Set([
  "bold",
  "italic",
  "strike",
  "code",
  "underline",
  "highlight",
  "link",
  "textStyle",
  "subscript",
  "superscript",
]);
const allowedAttrs: Record<string, string[]> = {
  paragraph: ["textAlign", "lineHeight", "indent", "kind"],
  heading: ["textAlign", "lineHeight", "indent", "level"],
  orderedList: ["start", "type"],
  taskItem: ["checked"],
  codeBlock: ["language"],
  tableCell: ["colspan", "rowspan", "colwidth"],
  tableHeader: ["colspan", "rowspan", "colwidth"],
  image: ["src", "alt", "title"],
  link: ["href", "target", "rel", "class"],
  textStyle: ["fontSize", "fontFamily", "color"],
  highlight: ["color"],
};
const fail = (): never => {
  throw new Error(
    "El contenido JSON del documento contiene formato o atributos no admitidos.",
  );
};
const integer = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const color = (v: string) =>
  /^(?:#[\da-f]{3,8}|[a-z]{1,24}|(?:rgb|hsl)a?\([\d.,%\s]+\))$/i.test(v);
function validAttribute(key: string, value: unknown): boolean {
  if (value === null) return true;
  if (key === "checked") return typeof value === "boolean";
  if (["indent", "level", "start", "colspan", "rowspan"].includes(key))
    return integer(
      value,
      key === "indent" ? 0 : 1,
      key === "indent" ? 8 : key === "level" ? 3 : 10000,
    );
  if (key === "colwidth")
    return (
      Array.isArray(value) &&
      value.length <= 100 &&
      value.every((v) => integer(v, 1, 10000))
    );
  if (typeof value !== "string") return false;
  switch (key) {
    case "textAlign":
      return ["left", "right", "center", "justify"].includes(value);
    case "kind":
      return ["title", "subtitle"].includes(value);
    case "fontSize":
      return (
        /^(?:\d{1,3}(?:\.\d{1,3})?)(?:px|pt|em|rem|%)$/.test(value) &&
        parseFloat(value) <= 200
      );
    case "lineHeight":
      return (
        /^\d{1,3}(?:\.\d{1,3})?(?:px|pt|em|rem|%)?$/.test(value) &&
        parseFloat(value) <= 200
      );
    case "fontFamily":
      return (
        value.length <= 200 &&
        (/^[a-zA-Z\s,"'-]+$/.test(value) ||
          /^var\(--font-geist-(?:sans|mono)\),\s*(?:sans-serif|monospace)$/.test(
            value,
          ))
      );
    case "color":
      return color(value);
    case "href":
      return (
        /^(?:https?:\/\/|mailto:|tel:|#|\/(?!\/))/i.test(value) &&
        !/[\u0000-\u0020]/.test(value)
      );
    case "src":
      return (
        /^https?:\/\/[^\s]+$/i.test(value) ||
        /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/.test(
          value,
        )
      );
    case "target":
      return ["_blank", "_self"].includes(value);
    case "rel":
      return /^(?:(?:noopener|noreferrer|nofollow|ugc)\s*)*$/.test(value);
    case "class":
      return value === "";
    case "type":
      return ["1", "a", "A", "i", "I"].includes(value);
    default:
      return value.length <= 1000;
  }
}
export function validateDocContent(input: unknown): DocContent {
  let count = 0;
  const decode = (value: unknown, depth: number, isMark = false): JsonNode => {
    if (
      ++count > 50000 ||
      depth > 50 ||
      !value ||
      typeof value !== "object" ||
      Array.isArray(value)
    )
      return fail();
    const source = value as Record<string, unknown>;
    if (
      typeof source.type !== "string" ||
      !(isMark ? markTypes : nodeTypes).has(source.type)
    )
      return fail();
    const node: JsonNode = { type: source.type };
    if (source.attrs !== undefined) {
      if (
        !source.attrs ||
        typeof source.attrs !== "object" ||
        Array.isArray(source.attrs)
      )
        return fail();
      node.attrs = {};
      for (const [key, attr] of Object.entries(source.attrs)) {
        if (
          !(allowedAttrs[node.type] ?? []).includes(key) ||
          !validAttribute(key, attr)
        )
          return fail();
        node.attrs[key] = attr;
      }
    }
    if (source.text !== undefined) {
      if (
        node.type !== "text" ||
        typeof source.text !== "string" ||
        !source.text
      )
        return fail();
      node.text = source.text;
    }
    if (source.content !== undefined) {
      if (isMark || !Array.isArray(source.content)) return fail();
      node.content = source.content.map((v) => decode(v, depth + 1));
    }
    if (source.marks !== undefined) {
      if (isMark || !Array.isArray(source.marks)) return fail();
      node.marks = source.marks.map((v) => decode(v, depth + 1, true));
    }
    if (isMark) {
      if (node.type === "link" && typeof node.attrs?.href !== "string")
        return fail();
      return node;
    }
    const children = node.content ?? [];
    if (node.type === "text" && (!node.text || children.length)) return fail();
    if (
      ["doc", "blockquote", "tableCell", "tableHeader"].includes(node.type) &&
      (!children.length || children.some((n) => !blockTypes.has(n.type)))
    )
      return fail();
    if (
      ["paragraph", "heading"].includes(node.type) &&
      children.some((n) => !["text", "hardBreak"].includes(n.type))
    )
      return fail();
    if (
      node.type === "codeBlock" &&
      children.some((n) => n.type !== "text" || n.marks?.length)
    )
      return fail();
    if (
      ["bulletList", "orderedList", "taskList", "table", "tableRow"].includes(
        node.type,
      )
    ) {
      const permitted =
        node.type === "tableRow"
          ? ["tableCell", "tableHeader"]
          : [
              node.type === "table"
                ? "tableRow"
                : node.type === "taskList"
                  ? "taskItem"
                  : "listItem",
            ];
      if (!children.length || children.some((n) => !permitted.includes(n.type)))
        return fail();
    }
    if (
      ["listItem", "taskItem"].includes(node.type) &&
      (children[0]?.type !== "paragraph" ||
        children.some((n) => !blockTypes.has(n.type)))
    )
      return fail();
    if (
      ["hardBreak", "horizontalRule", "image", "pageBreak"].includes(
        node.type,
      ) &&
      children.length
    )
      return fail();
    if (node.type === "image" && typeof node.attrs?.src !== "string")
      return fail();
    return node;
  };
  const result = decode(input, 0);
  if (result.type !== "doc" || JSON.stringify(result).length > 15 * 1024 * 1024)
    return fail();
  return result as DocContent;
}
