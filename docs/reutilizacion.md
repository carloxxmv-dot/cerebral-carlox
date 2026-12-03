# Reutilización selectiva

Componentes y motores autorizados por el propietario de Business Console. Copia por allowlist, sin historial, configuración de cuentas, datos, backend ni activos personales.

- `tailwind.config.ts`
- `postcss.config.mjs`
- `src/app/globals.css`
- `src/components/bc/cx.ts`
- `src/components/bc/icons.tsx`
- `src/components/bc/button.tsx`
- `src/components/bc/card.tsx`
- `src/components/bc/page-header.tsx`
- `src/components/bc/form.tsx`
- `src/components/bc/badge.tsx`
- `src/components/bc/misc.tsx`
- `src/components/bc/terminal.tsx`
- `src/components/bc/dialog.tsx`
- `src/components/bc/date-field.tsx`
- `src/components/bc/activity-scale.ts`
- `src/components/bc/pill-tabs.tsx`
- `src/components/bc/select-menu.tsx`
- `src/components/docs/doc-editor.css`
- `src/components/docs/doc-editor.tsx`
- `src/components/docs/doc-thumbnail.tsx`
- `src/components/docs/constants.ts`
- `src/components/docs/extensions.ts`
- `src/components/docs/html.ts`
- `src/components/docs/image.ts`
- `src/components/docs/popover.tsx`
- `src/components/docs/toolbar.tsx`
- `src/components/stories/colors.ts`
- `src/components/stories/draw-mode.tsx`
- `src/components/stories/fonts.ts`
- `src/components/stories/draft-store.ts`
- `src/components/stories/stickers.ts`
- `src/components/stories/builder.tsx`
- `src/components/stories/sticker-tray.tsx`
- `src/components/stories/types.ts`
- `src/components/stories/export.ts`
- `src/components/stories/paint.ts`
- `src/components/stories/text-editor.tsx`
- `src/components/stories/render.ts`
- `src/components/stories/ui.tsx`
- `src/components/agentes/room/iso.ts`
- `src/components/agentes/room/pieces.ts`
- `src/components/agentes/room/gym.ts`
- `src/components/agentes/room/tv-game.ts`
- `src/components/agentes/room/ana.ts`
- `src/app/fonts/stories/courier-prime-400.woff2`
- `src/app/fonts/stories/instrument-sans-500.woff2`
- `src/app/fonts/stories/gabarito-600.woff2`
- `src/app/fonts/stories/coiny-400.woff2`
- `src/app/fonts/stories/anton-400.woff2`
- `src/app/fonts/stories/yellowtail-400.woff2`
- `src/app/fonts/stories/marck-script-400.woff2`
- `src/app/fonts/stories/courier-prime-700.woff2`
- `src/app/fonts/stories/comic-neue-700.woff2`
- `src/app/fonts/stories/gravitas-one-400.woff2`
- `src/app/fonts/stories/instrument-sans-700.woff2`
- `src/app/fonts/stories/limelight-400.woff2`
- `src/app/fonts/stories/archivo-900-italic.woff2`
- `src/app/fonts/stories/literata-500.woff2`
- `src/app/fonts/stories/bodoni-moda-500-italic.woff2`
- `src/app/fonts/stories/caveat-600.woff2`
- `src/app/fonts/stories/fraunces-600.woff2`
- `src/app/fonts/stories/lexend-700.woff2`

Adaptaciones: fuentes de título del sistema; escena de sala vacía; adaptadores locales independientes; sanitización HTML sanitize-html; integración de Stories como borrador local. Las fuentes Stories son fuentes Google Fonts de distribución libre; licencias verificadas incluidas en `src/app/fonts/stories/licenses/`.


## Calendario y YouTube

La vista semanal de `src/components/social/calendar.tsx` y `week-scroll.ts` se reutiliza con adaptadores locales (`workspace/calendar-week.tsx`, `calendar-adapter.tsx`). Se conservan las 24 horas, creación por franja y navegación. Las vistas de mes/lista y el lote operan sobre el mismo contrato local.

El reproductor y editor de notas de YouTube se adaptan desde los componentes de la fuente, sin su catálogo, cuentas ni URLs: notas Tiptap, marcas temporales, posición de reproducción y pizarra por vídeo. El motor `ana.ts` de la allowlist se renombra `desk-motion.ts`; la sala no instancia ningún personaje.

## Biblioteca PDF

Se reutiliza `src/components/documentos/pdf-annotator.tsx` de Business Console, autorizado por el propietario, con persistencia exclusivamente local y sin endpoints del origen. Se conserva el motor de gestos, anotación y exportación rasterizada. Las adaptaciones incorporan tipos de PDF.js, cancelación de renderizados, guardado confirmado antes de cerrar, foco y distribución móvil.

`pdfjs-dist` distribuye PDF.js bajo Apache-2.0. El script de preparación copia `LICENSE`, el worker y los directorios `cmaps`, `standard_fonts` y `wasm` desde la dependencia fijada en el lockfile a `public/pdfjs`, conservando las licencias incluidas por el proveedor. Las reglas de escalado de `pdf-annotator.css` se adaptan de `pdfjs-dist/web/pdf_viewer.css` y se rigen por la misma licencia Apache-2.0. jsPDF, ya presente para documentos, genera la copia anotada; el original no se modifica.
