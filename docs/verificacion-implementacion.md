# Verificación de implementación

Estado: candidato local preparado; la revisión independiente de Dexter, su acta final y publicación corresponden a la siguiente fase. Este informe no sustituye esa revisión ni acredita un despliegue.

## Comprobaciones automáticas

- `npm run typecheck`: sin errores.
- `npm run lint`: sin errores ni advertencias de código. Next avisa de la futura retirada de `next lint`; no afecta al resultado actual.
- `npm test`: pruebas de contratos, corrupción y cuota de almacenamiento, sanitización de documentos HTML y validación estricta de JSON/atributos, importación PDF, lotes, notas YouTube y ciclo de captura. 47 pruebas superadas, cero fallos en la ronda conjunta posterior a QA1 del 3 de diciembre de 2026.
- `npm run audit:source`: sin coincidencias privadas conocidas en fuente. Es una búsqueda acotada; la revisión del contenido y allowlist también es necesaria.
- `npm audit --omit=dev`: cero vulnerabilidades detectadas.
- `npm run build`: compilación de producción correcta con generación de assets locales de PDF.js y Excalidraw.
- `npm run guardarrailes`: 24 avisos y cero bloqueos; los avisos acotados se explican a continuación.

## Avisos de guardarraíles revisados

La miniatura de documentos usa un desvanecido para cortar el contenido de una página, no un fondo decorativo. Stories conserva sombras y fondos translúcidos funcionales de sus controles sobre fotografías/vídeo, incluidos los paneles de stickers y exportación. Son parte del editor tipo Instagram solicitado, no del resto de la interfaz. La paleta del anotador PDF representa los colores que el usuario puede dibujar, no colores de marca.

Los `catch` sin notificación que quedan corresponden a captura de puntero opcional, lectura/escritura de preferencia de zoom, espera de fuentes, soporte alternativo de compresión de imagen y eliminación de un backup que ya no es necesario. El guardado de contenido no depende de esas rutas: fallos de documentos, escenas, PDFs, notas, espacio de trabajo y lote tienen estado de error. Un fallo del guardado de documentos impide volver o seguir un enlace interno hasta guardar o descargar el borrador y confirmar su comprobación. La descarga se solicita al navegador; la aplicación no finge comprobar que el archivo se guardó en disco.

## Recuperación y límites verificados

- El espacio de trabajo corrupto conserva el original y bloquea escrituras hasta importación/recuperación explícita.
- Stories recupera todos los archivos o bloquea el guardado; si un códec no puede decodificar el original, conserva el borrador y ofrece reintentar o descargar originales antes de descartar. Cuatro pruebas cubren recuperación parcial, reintento, referencias ausentes y errores de IndexedDB.
- El lote valida sus filas antes de renderizar; una copia corrupta se conserva hasta que el usuario la descarga o confirma descartarla.
- La importación JSON de documentos valida la estructura Tiptap, los atributos de nodos/marcas y sus valores antes de escribir o renderizar. Rechaza estilos inyectados, URLs activas, imágenes SVG y nodos desconocidos sin crear un documento vacío.
- Los cambios de documentos sobreviven al guardado y recarga; un fallo de cuota rechaza el guardado y no afirma que exista backup si también falla esa escritura.
- Los tests de captura simulan el stream, fin de compartición, permisos rechazados y cancelación. No equivalen a grabar una pantalla real en todos los navegadores. Se necesita comprobar el selector nativo en el navegador final y reproducir un archivo descargado.
- OAuth, publicación social, autenticación, Neon/Supabase, sincronización multiusuario y despliegue de propietario no están conectados. El producto los describe como pendientes; no hay credenciales de otro negocio.
- La revisión visual y de teclado a 320/393/768/1440 px, la matriz AC-01…AC-21 y la prueba manual de permisos se registran en la revisión independiente, sin darlas por hechas en este informe.

## Correcciones de QA1

El reloj de Home y del calendario se activa después de la hidratación del navegador y recibe la zona desde el snapshot de React; no consulta almacenamiento durante el render del servidor. Una prueba verifica que un mismo instante es 3 de diciembre en Madrid y 4 de diciembre en Kiritimati. Ajustes presenta el error de zona inválida en español.

Pizarras usa interfaz en español y no reinicia el estado de guardado por callbacks sin cambios de Excalidraw. Las pruebas verifican tanto la deduplicación durante/después de guardar como la persistencia de cambios reales de escena, archivos y viewport. Las comprobaciones de navegador sobre el nuevo SHA se realizan en la revisión independiente.

La validación de publicaciones exige una fecha local real en formato `YYYY-MM-DDTHH:mm` (segundos opcionales), sin normalización de días imposibles ni fechas parciales. La prueba final cubre año bisiesto, campos horarios fuera de rango y borradores/publicaciones manuales sin fecha.
