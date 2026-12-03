import cleanHtml from "sanitize-html";

const COLOR = /^(?:#[\da-f]{3,8}|[a-z]+|(?:rgb|hsl)a?\([\d.,%\s/+-]+\))$/i;
const LENGTH = /^\d+(?:\.\d+)?(?:px|pt|em|rem|mm|%)$/;

export function sanitizeHtml(html: string): string {
  return cleanHtml(html || "", {
    allowedTags: ["p", "h1", "h2", "h3", "h4", "h5", "h6", "br", "hr", "strong", "b", "em", "i", "u", "s", "del", "span", "mark", "sub", "sup", "blockquote", "pre", "code", "ul", "ol", "li", "a", "img", "table", "thead", "tbody", "tfoot", "tr", "td", "th", "colgroup", "col", "div", "label", "input"],
    allowedAttributes: {
      "*": ["style"],
      p: ["data-kind", "data-indent"],
      h1: ["data-indent"], h2: ["data-indent"], h3: ["data-indent"],
      h4: ["data-indent"], h5: ["data-indent"], h6: ["data-indent"],
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "width", "height"],
      ul: ["data-type"], ol: ["start"], li: ["data-type", "data-checked"],
      input: ["type", "checked", "disabled"],
      td: ["colspan", "rowspan", "colwidth"], th: ["colspan", "rowspan", "colwidth"],
      col: ["span", "width"], div: ["data-page-break", "class"], span: ["class"],
    },
    allowedClasses: { div: ["doc-page-break"], span: ["doc-img-ph"] },
    allowedSchemes: ["https", "http", "mailto"],
    allowedSchemesByTag: { img: ["https", "http", "data"] },
    allowProtocolRelative: false,
    allowedStyles: {
      "*": {
        color: [COLOR], "background-color": [COLOR],
        "font-family": [/^[\w\s,'"-]+$/], "font-size": [LENGTH],
        "font-weight": [/^(?:normal|bold|[1-9]00)$/], "font-style": [/^(?:normal|italic)$/],
        "text-align": [/^(?:left|center|right|justify)$/],
        "text-decoration": [/^(?:none|underline|line-through)(?:\s+(?:underline|line-through))?$/],
        "line-height": [/^\d+(?:\.\d+)?(?:%|px|em|rem)?$/],
        "margin-left": [LENGTH], width: [LENGTH], height: [LENGTH],
      },
    },
    transformTags: {
      a: (tagName, attrs) => ({ tagName, attribs: { ...attrs, target: "_blank", rel: "noopener noreferrer" } }),
      input: (tagName, attrs) => ({ tagName, attribs: { type: "checkbox", disabled: "", ...(Object.hasOwn(attrs, "checked") ? { checked: "" } : {}) } }),
      img: (tagName, attrs) => {
        const src = attrs.src || "";
        if (/^data:/i.test(src) && !/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z\d+/=\s]+$/i.test(src)) return { tagName: "span", attribs: {} };
        return { tagName, attribs: attrs };
      },
    },
  });
}

export function buildPreview(html: string, max = 3500): string {
  let out = sanitizeHtml(html).replace(
    /<img\b[^>]*>/gi,
    (tag) => (/src\s*=\s*("|')data:/i.test(tag) ? '<span class="doc-img-ph"></span>' : tag),
  );
  if (out.length > max) {
    out = out.slice(0, max);
    const lt = out.lastIndexOf("<");
    const gt = out.lastIndexOf(">");
    if (lt > gt) out = out.slice(0, lt);
  }
  return out;
}

const ENTITIES: Record<string, string> = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };

export function buildExcerpt(html: string, max = 200): string {
  const text = (html || "")
    .replace(/<\/(p|h[1-6]|li|blockquote|pre|tr|div)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
