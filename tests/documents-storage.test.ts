import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createDoc,
  loadDoc,
  saveDoc,
  listDocs,
  writeBackup,
  readBackup,
} from "../src/components/docs/store";
const values = new Map<string, string>();
let failKey = "";
Object.defineProperty(globalThis, "window", {
  value: {
    localStorage: {
      getItem: (k: string) => values.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (k === failKey) throw new Error("QuotaExceeded");
        values.set(k, v);
      },
      removeItem: (k: string) => values.delete(k),
    },
  },
});
test("document updates survive immediate reload with tables and sanitized HTML", async () => {
  values.clear();
  const meta = await createDoc({ title: "Own document" });
  await saveDoc(meta.id, {
    html: "<table><tr><td>Texto</td></tr></table><script>alert(1)</script>",
    content: { type: "doc", content: [{ type: "paragraph" }] },
  });
  const doc = await loadDoc(meta.id);
  assert.match(doc.html, /<td>Texto<\/td>/);
  assert.doesNotMatch(doc.html, /script/);
  assert.equal((await listDocs()).docs.length, 1);
});
test("document index quota failure rejects the creation and rolls back its record", async () => {
  values.clear();
  failKey = "cc-docs-index";
  await assert.rejects(createDoc({ title: "Cannot save" }));
  assert.equal(values.size, 0);
  failKey = "";
});
test("corrupt document index is not silently replaced by an empty list", async () => {
  values.clear();
  values.set("cc-docs-index", "broken");
  await assert.rejects(createDoc({ title: "Must not overwrite" }));
  assert.equal(values.get("cc-docs-index"), "broken");
});

test("backup failure is explicit and never claims the draft was saved", () => {
  values.clear();
  failKey = "cc-doc-backup:test";
  assert.equal(writeBackup("test", { title: "Unsaved" }), false);
  assert.equal(readBackup("test"), null);
  failKey = "";
  assert.equal(writeBackup("test", { title: "Saved backup" }), true);
  assert.equal(readBackup("test")?.title, "Saved backup");
});

test("malicious JSON styles are rejected before creating a document", async () => {
  values.clear();
  const payloads = [
    { type: "paragraph", attrs: { lineHeight: "1;position:fixed;inset:0" } },
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "Bad",
          marks: [
            {
              type: "textStyle",
              attrs: {
                fontSize: "12px;background:url(https://attacker.invalid/pixel)",
              },
            },
          ],
        },
      ],
    },
    { type: "image", attrs: { src: "data:image/svg+xml;base64,PHN2Zz4=" } },
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "Bad",
          marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
        },
      ],
    },
  ];
  for (const content of payloads)
    await assert.rejects(
      createDoc({ content: { type: "doc", content: [content] } }),
    );
  assert.equal(values.size, 0);
});
test("JSON formatting and table cells survive validated persistence", async () => {
  values.clear();
  const text = {
    type: "text",
    text: "Safe",
    marks: [
      {
        type: "textStyle",
        attrs: {
          fontSize: "14pt",
          fontFamily: "Georgia, serif",
          color: "#112233",
        },
      },
    ],
  };
  const paragraph = {
    type: "paragraph",
    attrs: { lineHeight: "1.5", indent: 0, textAlign: "left", kind: null },
    content: [text],
  };
  const cell = {
    type: "tableCell",
    attrs: { colspan: 1, rowspan: 1, colwidth: [120] },
    content: [paragraph],
  };
  const content = {
    type: "doc" as const,
    content: [
      { type: "table", content: [{ type: "tableRow", content: [cell] }] },
    ],
  };
  const meta = await createDoc({ content });
  assert.deepEqual((await loadDoc(meta.id)).content, content);
});
