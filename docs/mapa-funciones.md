# Mapa de funciones

| Ruta | Función y entrada | Implementación | Persistencia |
|---|---|---|---|
| `/` | Sala vacía y posts del día; nueva publicación | `workspace/home.tsx`, `workspace/room.tsx`, motor `agentes/room` | Workspace |
| `/ajustes` | Nombre local, marcas/negocios, tema, export/import, limpieza demo | `workspace/settings.tsx` | `cc-workspace-v1` |
| `/agentes` | Sala vacía y acceso a equipo/skills | `workspace/agents.tsx` | Workspace |
| `/agentes/equipo` | Crear/editar/eliminar fichas de agentes propios | `workspace/agents.tsx` | Workspace |
| `/agentes/skills-video` | Procesos propios, editar/exportar Markdown/eliminar | `workspace/agents.tsx` | Workspace |
| `/redes` | Calendario mensual, semana horaria original, lista, creación por franja | `workspace/social.tsx`, `calendar-week.tsx` | Workspace |
| `/redes/publicaciones` | Composer, archivos, filtros, editar/duplicar/eliminar, lote | `workspace/social.tsx`, `batch.tsx` | Workspace + `cc-batch-draft-v1` + IndexedDB |
| `/redes/feed` | Cuadrícula de borradores/planificados/manuales, ordenar arrastrando | `workspace/social.tsx` | Orden de posts Workspace |
| `/redes/stories` | Editor completo de imagen/vídeo, texto, dibujo, stickers, export, borrador social | `stories/` | IndexedDB `cc-stories-builder` |
| `/redes/tests` | Variantes A/B y resultados manuales, tasa descriptiva | `workspace/insights.tsx` | Workspace |
| `/redes/analitica` | Métricas manuales por marca/red/fecha, filtros, gráfica y export | `workspace/insights.tsx` | Workspace |
| `/pizarras` | Excalidraw completo, crear/importar/editar/exportar/eliminar | `workspace/boards.tsx` | `cc-boards-index` + IndexedDB `cc-media-v1/boards` |
| `/documentos` | Tiptap completo, favoritos, importación, JSON/PDF, biblioteca PDF con anotaciones | `workspace/documents.tsx`, `docs/`, `workspace/pdf-library.tsx` | `cc-docs-index`, `cc-doc:<id>`; PDF IndexedDB propio |
| `/captura` | Elegir pantalla, grabar, pausa/continuar/parar, vista previa y descarga | `workspace/capture.tsx`, `lib/capture/session.ts` | Memoria de sesión, descarga del usuario |
| `/videos/youtube` | URLs propias, etiquetas, favoritos, notas ricas, progreso, marcas temporales, pizarra por vídeo | `workspace/videos.tsx`, `videos/`, `lib/videos/local.ts` | `cc-youtube-v1`, pizarras relacionadas |

## Fronteras

`lib/local/model.ts` contiene contratos/validación puros. `lib/local/store.ts` adapta datos estructurados a localStorage sin escribir cuando hay corrupción; `replaceWorkspace` se reserva para recuperación/importación explícita. `lib/local/media.ts` almacena blobs y escenas en IndexedDB. UI consume estas funciones, sin base de datos privilegiada ni tokens en cliente. No hay API ni cron de publicación.

El archivo JSON «Exportar espacio» no incluye binarios. Documentos y pizarras se exportan desde sus herramientas; la biblioteca YouTube incluye import/export propios. No borrar los datos del navegador antes de descargar el contenido que se quiera conservar.
