# Plan de Cerebral Carlos

Encargo autorizado: copia adaptada funcional de Business Console, sin datos ni conexiones de origen. Orden de Rubén de 3 de diciembre de 2026; proceso completo Dexter y exclusivamente Astra 6 alto/medio. La orden de implementación cubre el alcance descrito; no implica que se haya aprobado expresamente una versión posterior de este documento.

Superficie: visual
Implementación: frontend
Verificación completa: sí
Copy: Astra

## Secuencia Dexter

1. Planificación: inspección de la fuente y su contrato visual, allowlist de componentes/motores, arquitectura local independiente.
2. Copy: textos de producto en español; estados veraces, demos rotuladas, ausencia de falsa autenticación o publicación. Sin copy comercial ni afirmaciones de resultados.
3. Implementación: contratos validados, adaptadores de almacenamiento local, herramientas completas y navegación adaptada.
4. Verificación: tipos, lint, pruebas, guardarraíles, build, dependencias, auditoría de contenido y revisión independiente en escritorio/móvil por Astra 6.
5. Entrega: repo limpio y público, guía de continuidad, matriz de resultados y conexión al Vercel de su propietario cuando exista acceso autorizado. No usar la cuenta Vercel de otro negocio.

## Arquitectura

Next.js 15 parcheado, React, TypeScript, tokens BC, Geist autoalojada. Sala y motores Stories/Tiptap/Excalidraw/PDF/YouTube heredados selectivamente y adaptados. localStorage versionado para metadatos y datos propios; IndexedDB para multimedia y escenas. Sin backend copiado, claves, cuentas de origen, cron ni conexiones a infraestructura ajena. La persistencia local es funcional; el siguiente agente conecta autenticación, Neon/Supabase y publicación real según la guía.

## Criterios de aceptación

- [AC-01] Marca «Cerebral Carlos», cerebro con destellos sin movimiento al hover, sidebar negro, pie «Manteca, coño».
- [AC-02] Web mode claro por defecto, App mode oscuro con temática de terminal; preferencia persistente y reduced-motion.
- [AC-03] Home con sala isométrica vacía sin personajes/identidad ajena, espacio de equipo activo y Posts diarios; sin ventas, beneficios ni metas.
- [AC-04] Crear, editar, seleccionar y eliminar marcas o negocios propios, con aislamiento de posts/tests/métricas y zona horaria.
- [AC-05] Agentes, equipo y skills de vídeo editables; ejemplos ficticios rotulados, eliminación selectiva y ningún runtime fingido.
- [AC-06] Omitir Creativos, Klaviyo, Ads Launcher, calendario personal, soporte, formación y server.
- [AC-07] Calendario social mensual, semana de 24 horas y lista; crear por día/hora y editar planificación local.
- [AC-08] Publicaciones con borrador, formato, red, caption, archivos, etiquetas, fecha, filtros, duplicación y eliminación; publicación manual exige enlace.
- [AC-09] Lote con varios archivos/filas/redes/fechas y borrador persistente; no enviar a redes.
- [AC-10] Feed como cuadrícula de perfil por marca, medios propios y orden editable.
- [AC-11] Stories Builder completo con dibujo, texto, stickers, medios, recuperación local y exportación imagen/vídeo; guardar como borrador social.
- [AC-12] Test de hooks A/B, resultados manuales y tasas verificables sin ganador estadístico inventado.
- [AC-13] Analítica social manual por marca/red/fecha, filtros, tabla, gráfica y export; vacíos sin datos inventados.
- [AC-14] Pizarras Excalidraw operativas, import/export, persistencia al salir y sin proyectos ajenos.
- [AC-15] Creador Tiptap operativo con tablas/formato/imágenes y export; biblioteca PDF con lectura/anotación local, sin documentos originales.
- [AC-16] Captura de pantalla con permiso explícito del navegador, grabar/pausar/continuar/finalizar, preview y descarga local; errores accionables.
- [AC-17] YouTube propio con enlaces, etiquetas, notas ricas, favoritos, marcas temporales, reanudar y pizarra vinculada; sin vídeos ni formación ajenos.
- [AC-18] Nombre local y ajustes preparados; manual extenso para conectar cuenta, OAuth, base de datos, almacenamiento, despliegue y retirar demos.
- [AC-19] Repo público auditado sin secretos, datos, activos personales ni endpoints de origen; dependencias sin vulnerabilidades detectadas por npm audit.
- [AC-20] Tipos, lint, pruebas, guardarraíles y build completos; revisión independiente Astra en escritorio/móvil. Los límites de captura física, integraciones y permisos se registran sin fingir verificación.

- [AC-21] Sin IA slop (FE-18), con excepciones heredadas exigidas por el encargo documentadas; retícula, foco y reflow a 320 px, móvil 393 px y escritorio 1440 px medidos en revisión.

## Límites aceptados del modo local

Una cuenta de navegador, sin sincronización entre dispositivos ni aislamiento multiusuario de servidor. La exportación del espacio guarda datos estructurados, no binarios; cada editor ofrece sus descargas. La fecha planificada se guarda como hora local de la marca, sin ejecutor. No hay conexión al Vercel, Neon/Supabase ni redes del propietario todavía. No se comparten capturas por enlace hasta añadir almacenamiento autenticado.
