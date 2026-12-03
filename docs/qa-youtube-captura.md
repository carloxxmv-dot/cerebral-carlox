# Verificación local de YouTube y Captura

Fecha: 3 de diciembre de 2026. Pruebas sobre la versión local, sin cuentas de terceros ni datos personales de otra instalación.

## YouTube

- Alta de un vídeo público de ejemplo de la documentación de YouTube, con título de prueba, etiquetas y nota inicial.
- Edición real en Tiptap: texto en negrita guardado y recuperado al volver a abrir el vídeo.
- Inserción de marca `#t=0`, recuperación de la marca y reproducción al pulsarla.
- Reproductor con `youtube-nocookie.com`, posición guardada de 10 segundos y restaurada en la siguiente apertura.
- Creación de pizarra vinculada, presencia en la galería y apertura desde el vídeo.
- Fallo de cuota simulado únicamente para la clave de esta biblioteca: el texto pendiente sigue visible, no permite abandonar el vídeo y se guarda correctamente al restaurar el almacenamiento y reintentar.
- Eliminación del vídeo conserva la pizarra, tal como dice la confirmación. Eliminación posterior de la pizarra desde la galería.
- Comprobación visual en escritorio de 1440 px y móvil de 393 px solicitado, con 385 px útiles en la captura de YouTube por la barra de desplazamiento. Claro y oscuro sin desbordamiento horizontal; controles y notas legibles.
- Limpieza final de las entradas de prueba y restauración del tema claro.

## Captura

La prueba del navegador **sustituyó temporalmente `getDisplayMedia` por un `canvas.captureStream()` sintético**, con un dibujo que decía «Fuente sintética de prueba». No grabó el escritorio ni validó u omitió permisos del sistema. `MediaRecorder`, la interfaz, el reproductor y la descarga sí fueron reales.

Recorrido: Grabar → Pausar → Continuar → Detener → reproducir/descargar. Resultado observado: Blob de 12.227 bytes, tipo `video/webm;codecs=vp9`, reproductor con datos suficientes para reproducir y pista finalizada. El archivo `.webm` se descargó completamente con ese tamaño. Navegar a YouTube y volver a Captura conservó el mismo archivo en memoria. Después se descartó la grabación, se retiró la sustitución y se recargó; se comprobó que `getDisplayMedia` volvía a ser nativo y que no quedaba una previsualización temporal. Las vistas de escritorio y móvil no desbordaban.

Queda pendiente probar el selector real de pantalla/ventana/pestaña, los permisos del sistema, el audio compartido y los formatos de otros navegadores. La prueba sintética no demuestra esas capacidades.

## Pruebas automatizadas

`node --import tsx --test tests/capture-videos.test.ts` cubre 12 casos: URLs permitidas y maliciosas, formato de biblioteca, notas enriquecidas y migración del texto plano, marcas, posición, pizarra vinculada, cuota, cambio concurrente, extensión según MIME, permiso rechazado, selector cancelado, pausa/continuación y finalización al dejar de compartir. Los casos de captura automatizados usan dobles de prueba, complementados por la prueba anterior con `MediaRecorder` real.

La API del reproductor sigue el contrato de la [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference). Los resultados de terceros dependen de su disponibilidad y política de inserción.
