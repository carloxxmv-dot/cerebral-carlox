"use client";

import "./doc-editor.css";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { sanitizeHtml } from "./html";

const SHEET_PX = 210 * (96 / 25.4);

export function DocThumbnail({ preview, title }: { preview: string; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const html = useMemo(() => sanitizeHtml(preview), [preview]);
  const hasContent = html.replace(/<[^>]+>/g, "").trim().length > 0 || /<(img|table|hr)\b|doc-img-ph/.test(html);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / SHEET_PX));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={box} className="relative aspect-[4/5] w-full overflow-hidden bg-white" aria-label={`Vista previa de ${title}`} role="img">
      <div
        className="doc-thumb-paper"
        style={{ transform: `scale(${scale})`, visibility: scale ? "visible" : "hidden" }}
        aria-hidden
      >
        {hasContent ? (
          <div className="doc-prose" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <div className="doc-prose" style={{ color: "#B0B0B0" }}>
            <p data-kind="title" style={{ color: "#C8C8C8" }}>{title}</p>
            <p>Documento en blanco</p>
          </div>
        )}
      </div>
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent" />
    </div>
  );
}
