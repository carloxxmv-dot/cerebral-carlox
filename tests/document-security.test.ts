import assert from "node:assert/strict";
import test from "node:test";
import { buildExcerpt, buildPreview, sanitizeHtml } from "../src/components/docs/html";

test("document imports remove active HTML and encoded script URLs", () => {
  const payloads = [
    '<img src=x onerror=alert(1)>',
    '<a href=javascript:alert(1)>texto</a>',
    '<a href="jav&#x61;script:alert(1)">texto</a>',
    '<a href="java&#10;script:alert(1)">texto</a>',
    '<svg><a xlink:href="javascript:alert(1)">texto</a></svg>',
    '<iframe srcdoc="<script>alert(1)</script>"></iframe><script>alert(1)</script>',
    '<form action="https://example.com"><input name="password" type="password"></form>',
    '<div style="position:fixed;inset:0;background-image:url(https://example.com)">texto</div>',
  ];
  for (const payload of payloads) {
    const result = sanitizeHtml(payload);
    assert.doesNotMatch(result, /<(?:script|iframe|svg|math|form|style)\b/i);
    assert.doesNotMatch(result, /\son\w+=|javascript:|xlink:href|srcdoc=|position:|background-image:|type="password"/i);
  }
  const malformed = '<math><mtext><table><mglyph><style><!--</style><img title="--><img src=x onerror=alert(1)>">';
  assert.equal(sanitizeHtml(malformed), '<table><img title="--&gt;&lt;img src=x onerror=alert(1)&gt;" /></table>');
});

test("document images reject active data formats and preserve local raster images", () => {
  assert.doesNotMatch(sanitizeHtml('<img src="data:image/svg+xml;base64,PHN2Zz4=">'), /<img/);
  assert.doesNotMatch(sanitizeHtml('<img src="data:text/html;base64,PHNjcmlwdD4=">'), /<img/);
  assert.match(sanitizeHtml('<img src="data:image/png;base64,aGVsbG8=" alt="Boceto">'), /data:image\/png;base64,aGVsbG8=/);
  assert.doesNotMatch(sanitizeHtml('<img src="//example.com/pixel.png">'), /src=/);
});

test("document formatting, tables and task lists survive sanitation", () => {
  const document = '<p data-kind="title" data-indent="1" style="font-size:24pt;text-align:center;color:#ff0000">Título <strong>editado</strong></p><table><tbody><tr><td colspan="2" style="width:50%">Celda</td></tr></tbody></table><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked></label><p>Listo</p></li></ul><div data-page-break="" class="doc-page-break"></div>';
  const result = sanitizeHtml(document);
  assert.match(result, /data-kind="title"/);
  assert.match(result, /font-size:24pt/);
  assert.match(result, /<strong>editado<\/strong>/);
  assert.match(result, /colspan="2"/);
  assert.match(result, /data-type="taskList"/);
  assert.match(result, /type="checkbox" disabled checked/);
  assert.match(result, /class="doc-page-break"/);
});

test("document links are safe and preview does not embed large image data", () => {
  assert.match(sanitizeHtml('<a href="https://example.com" rel="opener">Leer</a>'), /rel="noopener noreferrer"/);
  assert.match(buildPreview('<p>Hola</p><img src="data:image/png;base64,aGVsbG8=">'), /doc-img-ph/);
  assert.equal(buildExcerpt('<p>Hola &amp; mundo</p><p>Otra frase</p>'), "Hola & mundo Otra frase");
});
