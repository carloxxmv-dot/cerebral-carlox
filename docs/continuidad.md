# Cerebral Carlos · Guía de continuidad

Esta guía está dirigida a Carlos y al agente que termine su aplicación. Describe el alcance del producto, cómo usar la primera entrega local y cómo convertirla en un servicio con cuentas, datos compartidos y publicación real en redes. Las instrucciones de integración son un **plan de implementación**, no una afirmación de que esas conexiones ya existan.

## 1. Qué se entrega y qué falta

Cerebral Carlos es un espacio de trabajo para negocios y marcas que publican contenido orgánico. Incluye una sala de agentes, publicaciones diarias, equipo, vídeo, redes sociales, documentos, pizarras, captura de pantalla y biblioteca de YouTube. Conserva una barra lateral negra en modo web y ofrece un modo oscuro de estética terminal. La identidad es un cerebro con destellos discretos; el nombre permanece visible y no depende del hover.

No forman parte del producto los módulos de anuncios de pago, beneficios, ventas, email marketing, soporte, servidores privados ni calendarios personales ajenos. El calendario que sí pertenece al alcance es el editorial de redes sociales. Tampoco se deben importar empresas, usuarios, documentos, vídeos, accesos, tokens, repositorios privados ni medios de ninguna instalación de referencia.

**La primera entrega utiliza persistencia local del navegador.** Esta persistencia permite preparar trabajo y recuperarlo en ese mismo origen y navegador, pero no sustituye una base de datos con copias de seguridad. Desplegar la interfaz en una URL no crea cuentas, no comparte datos entre dispositivos y no activa publicaciones automáticas. Un agente creado en la interfaz es una ficha de organización, no un proceso de IA ejecutándose. Una fecha editorial no prueba que exista un envío programado.

Antes de trabajar, el siguiente agente debe revisar el código y los resultados de verificación del commit recibido. Si una capacidad de esta guía no está implementada, conservar su condición de pendiente y crear una tarea concreta. No presentar una maqueta como una integración completada.

## 2. Orden recomendado de lectura y trabajo

1. Leer `README.md`, este documento y el mapa de funciones del repositorio.
2. Ejecutar la aplicación con los comandos del README y probar el ciclo crear, editar, recargar y exportar.
3. Revisar qué entidades tienen ejemplos de demostración y qué datos ya creó Carlos.
4. Acordar un único backend principal: Supabase o Neon con autenticación y almacenamiento definidos.
5. Implementar primero usuarios, organizaciones y aislamiento; después migrar datos locales.
6. Conectar una sola cuenta de prueba de una sola red. Comprobar lectura y luego una publicación expresamente autorizada.
7. Añadir programación fiable, reconciliación, analítica y más redes.
8. Desplegar desde la cuenta de Carlos, verificar producción y registrar el estado real de cada módulo.

No empezar conectando todos los proveedores a la vez. Un recorrido pequeño comprobado de extremo a extremo revela los problemas de autorización y persistencia antes de multiplicarlos.

## 3. Primer uso sin servicios externos

La versión local no necesita que Carlos entregue contraseñas de redes. Puede crear sus negocios, organizar ideas, redactar, diseñar borradores y preparar una biblioteca de enlaces. Usar datos ficticios durante la revisión inicial; pasar a contenido real solo tras comprobar cómo se exporta y dónde se guarda.

Los datos pertenecen al origen web: el desarrollo en localhost, una preview y el dominio definitivo tienen almacenes distintos. Cambiar de puerto, perfil, navegador o dominio puede hacer que la aplicación parezca vacía sin que haya borrado el almacén anterior. La navegación privada puede descartar datos al cerrar. Limpiar los datos del sitio sí puede eliminarlos.

Antes de actualizaciones importantes, exportar la copia local si la versión ofrece esa acción y abrir el archivo para confirmar que contiene registros. Guardar la copia fuera del repositorio público. No almacenar tokens ni contraseñas en documentos o exportaciones.

### Crear la estructura de Carlos

En la entrega local, el selector representa negocios o marcas mediante una misma colección de marcas. La jerarquía formal empresa → varias marcas pertenece al modelo remoto propuesto; no asumir que ya existe como dos niveles independientes.

- **Negocio o empresa:** unidad de trabajo que agrupa marcas. Crear el nombre que Carlos use y una zona horaria explícita cuando exista backend.
- **Marca:** identidad editorial dentro de ese negocio. Una cuenta social debe vincularse a una marca concreta, aunque una misma persona administre varias.
- **Agente:** nombre, función, instrucciones operativas y especialidad. La sala inicial puede estar vacía; no debe heredar agentes de otra persona.
- **Equipo:** ficha de una persona y su función. En local no equivale a una invitación ni concede acceso remoto. Con backend, separar la ficha editorial de la membresía autenticada.
- **Skill de vídeo:** instrucciones o recursos que Carlos aporte para trabajar sus vídeos. Guardar una skill no instala un editor ni habilita ejecución automática.

Crear primero una marca con el nombre del negocio. Añadir una publicación de prueba, un documento, una pizarra y un enlace de YouTube. Recargar y confirmar que todo persiste y que la publicación pertenece a la marca correcta. En esta versión documentos, pizarras, vídeos y fichas de agentes son compartidos dentro del espacio local; el filtro por marca se aplica a publicaciones, hooks y métricas. Solo entonces retirar ejemplos.

## 4. Retirar la demostración sin perder trabajo

El objetivo de la limpieza es borrar los ejemplos, no restablecer toda la aplicación. La implementación debe identificar las entidades demo de forma explícita. No decidir por palabras del título como «ejemplo», por fecha de creación ni por el orden de las filas.

Procedimiento de revisión:

1. Exportar el estado local actual y conservarlo fuera del repositorio.
2. Crear un registro real de control en cada módulo que tenga demo.
3. Revisar la acción de retirada de demo y su lista de colecciones afectadas en el código.
4. Ejecutar la retirada selectiva; no usar `localStorage.clear()` ni borrar toda la base del navegador.
5. Confirmar que desaparecen solo los registros marcados como demo.
6. Recargar y comprobar que la demo no se vuelve a sembrar automáticamente.
7. Confirmar que negocio activo, tema y registros reales siguen intactos.
8. Si una entidad real depende de una demo, reasignarla antes de retirar la demo o bloquear la eliminación con un mensaje claro.

En la futura base de datos, usar un indicador equivalente a `is_demo` y una versión de semilla. Separar una instalación nueva de una instalación vacía por decisión del usuario: «no hay filas» no significa «volver a crear ejemplos». Mantener un evento de auditoría con el número de ejemplos retirados, sin incluir contenido privado en logs.

Una importación debe validar versión, tamaño y tipos antes de escribir, mostrar un resumen y aplicar todo de forma atómica. No sobrescribir silenciosamente las entidades reales por coincidencia de nombre. Mantener identificadores estables y un mapa de equivalencias durante la migración.

## 5. Recorrido y límites de cada módulo

### Inicio y sala de agentes

La sala inicial es una ilustración vacía: no renderiza personas, ni siquiera las fichas de demostración. Las fichas se organizan en la sección de equipo; crear una no inicia un proceso ni añade todavía un personaje a la sala. El contador diario debe derivar de publicaciones editoriales del negocio activo, con una definición visible del estado que se cuenta. No mezclar borradores, programadas y publicadas en un indicador que parezca un resultado real de una red.

La zona horaria del negocio debe decidir qué significa «hoy». Una publicación a medianoche UTC puede pertenecer al día anterior en la zona del usuario. Tras conectar redes, las publicaciones confirmadas se cuentan por fecha efectiva del proveedor, no por el momento de crear el borrador.

### Agentes, equipo y vídeo

Las fichas locales permiten organizar el trabajo. Una futura ejecución de agentes requiere un servicio aparte: identidad técnica, límites de herramientas, historial, presupuesto y aprobación de acciones externas. No introducir una clave de un modelo en el navegador para simular una integración.

Para miembros del equipo, distinguir «contacto guardado», «invitación enviada», «invitación aceptada» y «miembro con acceso». Una lista de equipo no puede mostrar acceso concedido si no hay autenticación. La revocación debe impedir nuevas lecturas, escrituras y descargas privadas.

### Redes sociales y calendario editorial

El calendario local ofrece mes, semana y lista; permite reprogramar arrastrando. Las publicaciones permiten guardar medios en IndexedDB y el feed permite reordenar piezas. Estas operaciones son locales. Organizar por marca, canal, formato y estado. Mantener separadas la intención editorial y la entrega al proveedor. Un borrador puede tener una fecha deseada sin que esté en una cola real. Cambiar de marca debe filtrar calendario, publicaciones, feed y analítica de manera consistente.

La primera conexión recomendable es una cuenta de prueba de Instagram o la red prioritaria de Carlos. «Tipo Metricool» describe el objetivo funcional de calendario y gestión multicuenta; no implica que se esté usando su API ni que todas sus capacidades sean reproducibles con cualquier permiso.

### Publicación y feed

El editor prepara texto, medios y destinos. La vista del feed organiza el aspecto editorial. Una cuadrícula local no asegura que la plataforma vaya a conservar ese orden: puede haber contenidos fijados, publicaciones ajenas, cambios de formato y restricciones de API.

El feed permite arrastrar piezas o usar «Antes» y «Después» con teclado y pantalla táctil. El lote conserva su borrador local; si el archivo recuperado está dañado, bloquea las escrituras y permite descargar el original antes de descartarlo expresamente. Esta recuperación no borra las publicaciones ya guardadas.

Al conectar una red, el feed debe separar borradores locales de publicaciones importadas. Guardar el identificador de proveedor y el enlace permanente al confirmar la publicación. No marcar como publicado un registro que solo tenga un contenedor de medios creado o una petición aceptada.

### Stories builder

La edición de una Story y su publicación son capacidades distintas. Guardar el proyecto editable y un manifiesto de recursos. Definir formato, tamaño, duración y zonas seguras según el destino elegido. La exportación debe mantener tipografías, posiciones, recortes y orden de escenas.

Antes de habilitar «publicar Story», comprobar que la cuenta, el flujo de autorización y la versión de API admiten esa operación. Elementos interactivos de la app móvil, música, enlaces, encuestas o stickers pueden no tener un equivalente publicable por API. Mostrar la limitación en el control afectado; no convertir silenciosamente el diseño a una imagen que pierda sus funciones.

Si no se soporta publicación automática para un diseño, ofrecer exportación y publicación manual. No intentar automatizar el móvil para eludir restricciones del proveedor.

### Test de hooks

Guardar hipótesis, variantes, audiencia, métrica principal, ventana de medición y piezas asociadas. Un registro manual de resultados es una ayuda editorial, no un experimento causal. No declarar un ganador a partir de datos ficticios, muestras insuficientes o métricas con denominadores distintos.

Para resultados reales, vincular cada variante al identificador de la publicación y guardar la cobertura de datos. Diferenciar retención, visualizaciones, alcance, interacciones y clics. Mostrar «sin datos» cuando no exista medición; cero significa que el proveedor devolvió un cero válido.

### Analítica

La analítica conectada debe leer datos persistidos, indicar última sincronización y permitir filtrar cuenta, marca y periodo. Separar valores manuales o demo de valores obtenidos del proveedor. No sumar métricas incompatibles como si fueran una única audiencia.

Mantener definiciones, unidad, periodo y fuente de cada indicador. Si la API elimina o renombra una métrica, conservar el histórico con su definición original y señalar el cambio. Mostrar periodos incompletos y errores de sincronización, no números inventados para llenar una tarjeta.

### Documentos

La pestaña «Mis documentos» contiene el creador de texto. «Biblioteca PDF» admite archivos PDF de hasta 100 MB, valida su cabecera y comprueba que PDF.js pueda abrirlos antes de guardarlos. Permite buscar, marcar favoritos, renombrar, descargar el original y eliminar el archivo junto con sus anotaciones. Los documentos protegidos con contraseña o dañados se rechazan con un mensaje; no se envían a ningún servidor.

El lector PDF hereda de Business Console la selección de texto, desplazamiento, zoom, rotulador, subrayado recto u ondulado, bolígrafo, goma y deshacer/rehacer. Guarda las anotaciones localmente después de cada edición y «Guardar y cerrar» espera la confirmación de IndexedDB. Si el guardado falla, permanece abierto para reintentar; la recarga del navegador avisa mientras existan cambios pendientes. La descarga «PDF anotado» genera una copia con cada página rasterizada y las marcas visibles; no conserva el texto seleccionable del original. La descarga original conserva el archivo exacto.

PDF.js se instala con versión exacta en `package-lock.json`; `scripts/prepare-assets.mjs` prepara su worker, CMaps, fuentes y WASM en `public/pdfjs` junto a las licencias. Todos esos recursos se sirven desde la propia aplicación. No se usa un CDN. Al actualizar la dependencia, regenerar los recursos y repetir lectura, selección de texto y descarga: el formato CSS de la capa de texto puede cambiar. El PDF original y las anotaciones permanecen separados para permitir una futura migración. No hay sincronización entre dispositivos ni resolución de conflictos si dos pestañas anotan simultáneamente el mismo documento. Los PDF muy largos pueden requerir mucha memoria; antes de uso intensivo conviene añadir renderizado de páginas por visibilidad.

Crear un documento vacío, titularlo, editarlo y recuperarlo tras recarga. Comprobar el último carácter escrito al salir inmediatamente. La futura persistencia remota debe mostrar «guardando», «guardado» y «error» según una confirmación real, y preservar una copia local recuperable si la red falla.

Guardar formato estructurado o texto según el editor utilizado, con una versión de esquema. No aceptar HTML sin sanitizar. Las imágenes deben ser recursos asociados, no cadenas enormes incrustadas en cada revisión. Añadir historial de versiones antes de colaboración simultánea.

### Pizarras

La escena editable es la fuente de verdad; una captura PNG no la sustituye. Guardar objetos, posiciones, estilos, orden y referencias a medios. No permitir que la escena vacía inicial del editor sobrescriba una escena aún no hidratada.

La versión local espera la carga inicial y serializa las revisiones antes de confirmar el guardado. Un índice o escena corruptos no se sustituyen por datos vacíos: se bloquean escrituras y se permite descargar el original. Si falla el guardado, conserva la edición en memoria para exportarla o reintentar, y avisa al recargar con cambios pendientes. Mantener estas garantías al conectar el backend: probar dibujar, cambiar de ruta inmediatamente, volver y recargar. Al guardar medios aparte, esperar a que existan antes de confirmar la escena que los referencia.

### Captura de pantalla

La captura depende del permiso explícito del navegador y del sistema operativo. El usuario elige la pantalla, ventana o pestaña compartida. La disponibilidad de audio de sistema y los formatos de vídeo varían entre navegadores; probar las combinaciones reales antes de prometerlas.

La implementación actual permite iniciar, pausar, continuar, detener y descargar. Solicita audio de la pestaña o del sistema cuando el navegador lo ofrece; no incluye mezcla de micrófono. Prueba formatos WebM y MP4 según compatibilidad del navegador y detiene la captura al alcanzar aproximadamente 512 MB. La grabación permanece en memoria de la pestaña y se conserva al navegar dentro de la aplicación; salir del módulo detiene y finaliza la captura. No se restaura después de recargar o cerrar. «Descarga solicitada» significa que se pidió al navegador guardar el archivo, no que la aplicación pueda comprobar la escritura en disco.

El recorrido mínimo es iniciar, detener y descargar una grabación local. Detener todas las pistas al terminar o cancelar. No subir la grabación automáticamente. Una URL `blob:` es temporal del navegador y no sirve como enlace compartido entre dispositivos.

Probar grabación corta, permiso denegado, usuario que detiene desde el aviso del navegador y cierre de la pantalla de grabación. Para vídeos grandes, evitar acumular todo en memoria indefinidamente; planificar almacenamiento por fragmentos o carga multipart cuando se implemente persistencia remota.

### YouTube

La biblioteca guarda los enlaces y etiquetas que Carlos añada. No debe traer vídeos ni listas personales de otra instalación. Validar URLs de YouTube y extraer un identificador de vídeo mediante un parser; no aceptar cualquier URL como iframe.

La biblioteca local admite título, etiquetas separadas por comas, notas enriquecidas, favoritos y búsqueda por título, etiquetas o texto de las notas. Empieza vacía y monta el reproductor con `youtube-nocookie.com` al abrir un vídeo. La API de reproducción se carga desde YouTube; reproducir sigue contactando con ese servicio y puede mostrar anuncios. La lista carga miniaturas desde `i.ytimg.com`, por lo que listar enlaces ya produce peticiones a YouTube. El título se introduce manualmente. No obtiene automáticamente los vídeos de un canal ni consulta sus métricas privadas.

El editor de notas reutiliza Tiptap con títulos, negrita, cursiva, subrayado, resaltado, listas, tareas, citas, código, enlaces HTTP/HTTPS, deshacer y rehacer. Cada edición se guarda inmediatamente en almacenamiento local. Las notas anteriores en texto plano se convierten en párrafos sin interpretar HTML. El botón «Añadir marca» inserta el minuto actual como enlace `#t=<segundos>`; pulsarlo en las notas o en la lista de marcas lleva el reproductor a ese instante. No añade marcas mediante atajos de teclado. El panel de notas puede ocultarse sin perder su contenido.

La posición de reproducción se guarda cada diez segundos mientras suena el vídeo, al pausar, al ocultar la página y al salir. Al volver se reanuda desde ese punto; cuando termina, la posición vuelve a cero. La función depende de que YouTube cargue y permita la reproducción insertada. Si falla la red o el vídeo es privado, está retirado o restringe inserciones, aparecen un error y una opción de reintentar; el enlace «Ver en YouTube» sigue disponible. El dominio de privacidad mejorada no elimina anuncios ni equivale a una navegación anónima.

«Crear pizarra» vincula una escena de Excalidraw al vídeo, la abre a pantalla completa y también la deja accesible en Pizarras. «Volver al vídeo» espera el guardado pendiente. Las notas escritas y la escena se conservan por separado. Eliminar el vídeo borra su entrada y sus notas, pero conserva la pizarra en la galería; la confirmación lo indica. La pizarra se elimina desde Pizarras cuando Carlos lo decida.

Los datos corruptos bloquean nuevas escrituras y permiten descargar el JSON original. Un error de cuota o permisos conserva las notas pendientes en memoria, muestra «Sin guardar» y permite reintentar; no cerrar ni recargar sin conservar ese texto. Si otra pestaña ha cambiado la biblioteca, se rechaza la sobrescritura para no perder sus cambios. Antes de migrar, comprobar un vídeo con formato, marca de tiempo, posición y pizarra, además de entradas antiguas que solo tengan texto.

Guardar un enlace o reproducir un vídeo público no necesita autorizar el canal. Subir vídeos, consultar datos privados o editar un canal sí requiere una integración específica. Para ella, crear un proyecto de Google de Carlos, habilitar la API correspondiente, configurar consentimiento y usar OAuth de servidor. La API de datos y la de analítica tienen permisos y usos distintos. [Autenticación de YouTube](https://developers.google.com/youtube/data/guides/authentication).

## 6. Mapa técnico de la entrega local

La base usa Next.js App Router, React, TypeScript y Tailwind. El editor de documentos usa Tiptap; las pizarras, Excalidraw. El código de captura está en `src/components/workspace/capture.tsx` y `src/lib/capture/session.ts`; YouTube está en `src/components/workspace/videos.tsx` y `src/lib/videos/local.ts`. El espacio local se define en `src/lib/local/model.ts`, su persistencia en `src/lib/local/store.ts` y los blobs/escenas en `src/lib/local/media.ts`. Los estilos y tokens del repositorio son la referencia para extender pantallas; no añadir otro sistema visual para cada integración.

| Ruta | Función |
| --- | --- |
| `/` | Inicio, sala y publicaciones diarias |
| `/agentes` | Fichas de agentes |
| `/agentes/equipo` | Organización del equipo |
| `/agentes/skills-video` | Recursos e instrucciones de vídeo |
| `/redes` | Calendario editorial |
| `/redes/publicaciones` | Borradores y planificación |
| `/redes/feed` | Vista del feed editorial |
| `/redes/stories` | Editor de Stories |
| `/redes/tests` | Pruebas de hooks |
| `/redes/analitica` | Registro y vista de métricas |
| `/pizarras` | Escenas y notas |
| `/documentos` | Documentos editables |
| `/captura` | Grabación con descarga local |
| `/videos/youtube` | Biblioteca de enlaces propios |
| `/ajustes` | Preferencias locales y continuidad |

Los nombres de almacenamiento de esta entrega son `cc-workspace-v1` para el espacio editorial, `cc-media-v1` en IndexedDB para medios y pizarras, `cc-stories-builder` para proyectos de Stories, claves `cc-doc*` para documentos de texto, `cc-pdfs-index` para el catálogo PDF y `cc-youtube-v1` para la biblioteca de YouTube. Los medios locales aceptan archivos de imagen, vídeo o audio hasta 250 MB por archivo; la cuota disponible depende del navegador. Confirmar claves y límites en el código antes de cualquier migración: son formatos de implementación, no una API pública estable. Los originales PDF se guardan en `cc-media-v1/files` bajo `pdf:file:<id>` y sus trazos en `cc-media-v1/boards` bajo `pdf:annotations:<id>`. La copia JSON del espacio editorial no incluye estos archivos: descargar los originales y las copias anotadas antes de borrar los datos del navegador.

`cc-youtube-v1` conserva un array de objetos `{id,title,url,tags,notes,favorite,createdAt}`. Se han añadido campos opcionales compatibles con entradas anteriores: `notesDoc` (JSON de Tiptap validado), `positionSeconds`, `durationSeconds`, `boardId` y `notesMode`. `notes` conserva la versión textual para búsqueda y migraciones; no sustituir el documento enriquecido por ese resumen. La UI está en `src/components/workspace/videos.tsx`, el editor y reproductor en `src/components/videos/`, y el contrato, validador y extracción de marcas en `src/lib/videos/local.ts`. Una pizarra vinculada usa inicialmente `video-<idYouTube>` como identificador, queda en `cc-media-v1` / almacén `boards`, y su título figura en `cc-boards-index`. Migrar ambas partes junto con `boardId`; un backup de enlaces solamente no contiene la escena. El almacenamiento de YouTube es global al navegador, no está separado por marca en esta entrega.

Los estados editoriales locales distinguen `draft`, `planned` y `manualPublished`. El último necesita una evidencia manual, como el enlace de la publicación, y no demuestra una conexión API. La exportación JSON del espacio no debe darse por copia completa de todos los blobs y editores. Inventariar y exportar cada almacén antes de trasladar de navegador o de dominio.

### Separación para la siguiente implementación

Mantener la UI y los validadores puros separados de acceso privilegiado, cifrado, OAuth y tareas programadas. Introducir repositorios de datos por funcionalidad con operaciones equivalentes a listar, obtener, crear, actualizar, archivar y exportar. El adaptador local y el remoto deben aplicar el mismo contrato de producto.

No convertir llamadas del componente a la base de datos en un sustituto de la autorización. Una ruta API o una server action debe comprobar sesión y membresía antes de cada operación. La selección de negocio que envía el navegador es una petición, no una prueba de permiso.

Las rutas de API que aparecen a continuación son **propuestas a crear**, no endpoints operativos de la entrega: `/api/workspaces`, `/api/brands`, `/api/documents`, `/api/boards`, `/api/media`, `/api/social/connections`, `/api/social/oauth/callback`, `/api/social/posts` y `/api/jobs/publish`. Elegir los nombres definitivos al implementar y actualizar esta guía.

## 7. Elegir un backend principal

Elegir **Supabase o Neon**, no mantener los mismos datos en ambos para «tener las dos opciones». Dos fuentes de verdad introducen conflictos, duplican la operación y complican permisos y borrados. La interfaz local puede mantenerse como modo offline controlado, con sincronización explícita.

### Opción A · Supabase

Es una opción si Carlos quiere coordinar Postgres, autenticación y almacenamiento dentro de un mismo proyecto. Crear el proyecto bajo su organización, elegir la región adecuada y separar desarrollo de producción. Revisar la documentación actual antes de instalar SDK o generar migraciones; el proveedor publica cambios de CLI y permisos. [Registro oficial de cambios](https://supabase.com/changelog).

Secuencia propuesta:

1. Crear proyecto de desarrollo con propietario y facturación de Carlos.
2. Definir proveedor de acceso: por ejemplo, correo verificado o un proveedor social para entrar a Cerebral. Esto es independiente de autorizar una cuenta de Instagram.
3. Configurar URLs de aplicación y callbacks por entorno. No aceptar redirecciones arbitrarias enviadas por el navegador.
4. Crear tablas y migraciones versionadas. Aplicarlas primero en desarrollo.
5. Activar políticas por fila en tablas expuestas y probar que un usuario no puede leer ni cambiar datos de otra organización.
6. Crear buckets privados y permisos de archivos coherentes con la membresía.
7. Introducir las variables de servidor y cliente que requiera la integración; nunca publicar la clave privilegiada.
8. Conectar un módulo pequeño, probar dos usuarios de organizaciones distintas y después migrar el resto.

Las políticas deben comprobar membresía real, no solo que exista una sesión. Los cambios necesitan validar tanto la fila de origen como la de destino; esto evita trasladar una entidad a otra organización manipulando su identificador. No basar roles de autorización en metadatos que el usuario puede editar. [RLS de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

Los archivos requieren sus propias políticas. En particular, reemplazar un objeto necesita los permisos aplicables a lectura y actualización además de creación. No hacer público el bucket para solucionar un error de acceso. [Control de acceso de Storage](https://supabase.com/docs/guides/storage/security/access-control).

### Opción B · Neon

Es una opción si Carlos prefiere Postgres con una capa de servidor que controle el acceso y una elección explícita de autenticación y almacenamiento. No asumir que una cadena de conexión instala esas otras piezas. Evaluar la oferta actual de Neon y los proveedores elegidos antes de cerrar arquitectura.

Secuencia propuesta:

1. Crear proyecto y entornos de Carlos; no reutilizar una base de otro producto.
2. Seleccionar autenticación y documentar quién emite las sesiones y dónde se verifican.
3. Configurar acceso Postgres desde servidor con un rol de aplicación limitado.
4. Usar una estrategia de conexiones compatible con el despliegue. Neon documenta conexión agrupada para gestionar concurrencia; revisar las limitaciones de transacciones y estado de sesión antes de apoyarse en ellas. [Connection pooling](https://neon.com/docs/connect/connection-pooling).
5. Seleccionar almacenamiento de objetos privado y una política de URLs temporales.
6. Crear migraciones y autorización por organización antes de exponer CRUD.
7. Probar concurrencia, transacciones y aislamiento con dos organizaciones.

Si se aplica RLS mediante un contexto de organización en Postgres, establecerlo dentro de la misma transacción de cada operación y verificar que no se filtra entre conexiones agrupadas. No usar un rol que eluda las políticas en solicitudes normales de usuarios. Las migraciones pueden usar otro rol, aislado y no disponible en el cliente.

### Decisión que debe quedar escrita

Registrar en el repo la opción elegida, región, proveedor de identidad, almacenamiento, esquema de permisos, estrategia de copias, migraciones y recuperación. Los nombres públicos de variables pueden documentarse; sus valores y los identificadores privados de proyecto deben quedar en el gestor de configuración, no en este manual público.

## 8. Modelo de datos propuesto para varios usuarios

Este esquema es una propuesta para diseñar las migraciones. No es una descripción de tablas ya creadas.

| Entidad propuesta | Datos principales | Regla de aislamiento |
| --- | --- | --- |
| `users` | Identidad de acceso, perfil mínimo | Acceso personal y administración autorizada |
| `organizations` | Espacio propietario | Solo miembros activos |
| `memberships` | Usuario, organización, rol, estado | Cambios reservados a administración |
| `businesses` | Empresa, organización, zona horaria | Pertenece a una organización |
| `brands` | Marca, empresa, identidad editorial | Empresa dentro de la misma organización |
| `agents` | Fichas e instrucciones | Organización y marca opcional |
| `team_profiles` | Fichas editoriales | No conceden acceso por sí mismas |
| `video_skills` | Recursos e instrucciones | Organización y marca opcional |
| `documents` | Título, contenido estructurado, revisión | Organización; creador y permisos |
| `document_revisions` | Versiones recuperables | Hereda acceso del documento |
| `boards` | Escena, revisión, esquema | Organización; medios con igual alcance |
| `media_assets` | Clave de objeto, tipo, tamaño, hash | Organización, nunca URL pública permanente por defecto |
| `story_projects` | Escenas y recursos | Organización y marca |
| `social_connections` | Cuenta externa, permisos y caducidad | Marca; secretos separados y cifrados |
| `posts` | Texto, formato, intención editorial | Organización y marca |
| `post_targets` | Cuenta, variantes, fecha, estado | Una entrega por destino |
| `publish_attempts` | Intentos, claves únicas, resultado | Solo servidor y operadores autorizados |
| `metric_snapshots` | Cuenta, publicación, métrica, periodo | Misma organización que la fuente |
| `hook_tests` | Hipótesis y variantes | Organización y marca |
| `youtube_links` | ID de vídeo, título, etiquetas | Organización y marca opcional |
| `share_links` | Hash de token, caducidad, revocación | Solo recursos autorizados |
| `audit_events` | Actor, acción, recurso, fecha | Lectura restringida, sin secretos |

Añadir `created_at`, `updated_at`, `created_by`, `version` e `is_demo` donde corresponda. Para entidades archivables, definir `archived_at`; no mezclar borrado lógico y eliminación física sin política.

Las relaciones deben impedir inconsistencias aunque alguien llame directamente a la API. Una publicación no puede enlazar una cuenta de otra marca; una marca no puede declarar una empresa de otra organización. Usar restricciones y claves compuestas cuando ayuden a verificar estas relaciones.

### Roles sugeridos

- **Propietario:** administra organización, miembros e integraciones.
- **Administrador:** gestiona operaciones según límites acordados, sin transferir propiedad automáticamente.
- **Editor:** crea y modifica contenido; publicar puede ser un permiso adicional.
- **Lector:** consulta los recursos asignados, sin modificar ni conectar cuentas.

Probar la matriz real en servidor. Ocultar un botón no protege el endpoint. La invitación debe expirar, estar vinculada al destinatario previsto y consumirse una sola vez. Revocar acceso requiere comprobar también archivos y enlaces compartidos, no solo retirar la fila de la lista de equipo.

### Pruebas mínimas de aislamiento

Con usuario A en organización A y usuario B en organización B, intentar leer y editar el documento de B con la sesión de A; repetir con IDs en URL, body y parámetros. Intentar vincular un medio de B a una pizarra de A, obtener una URL firmada para ese medio y asignar una publicación a una conexión de B. Todas deben fallar sin revelar el contenido. Repetir tras revocar la membresía y con una sesión caducada.

## 9. Acceso de Carlos y gestión de secretos

«Tu cuenta» en la interfaz local representa preferencias, no un inicio de sesión verificado. Antes de usar datos compartidos, implementar registro o invitación inicial, verificación, acceso, cierre de sesión, recuperación y caducidad. Crear el primer propietario mediante un procedimiento controlado; no hacer propietario al primer usuario que visite una web pública por accidente.

Las contraseñas las gestiona el proveedor de identidad. Los tokens sociales se cifran en servidor, con una clave separada de la base de datos y un procedimiento de rotación. Guardar scopes, fecha de expiración, proveedor y cuenta asociada fuera del ciphertext para poder operar sin mostrar el secreto.

No colocar secretos en variables con prefijo público, `localStorage`, logs, capturas, URLs, ejemplos de README ni exportaciones. El repositorio es público: `.env.local`, credenciales de despliegue, carpetas de configuración autenticada y volcados deben estar excluidos del control de versiones.

Diferenciar tres autorizaciones: entrar a Cerebral, pertenecer a una organización y permitir a Cerebral actuar sobre una red social. Cerrar sesión en Cerebral no debería borrar documentos; desconectar Instagram sí debe impedir nuevas publicaciones y detener los trabajos pendientes que dependan de esa conexión.

## 10. Medios, autosave y enlaces compartidos

### Almacenamiento y subida

Diseñar una subida con autorización previa, límite de tamaño, validación de tipo real, clave de objeto no predecible y finalización confirmada. La base guarda metadatos; el almacén de objetos guarda bytes. No usar base64 en Postgres como estrategia general para vídeos.

Una subida interrumpida debe poder cancelarse o limpiarse después. No confirmar un documento como guardado si sus medios todavía no son recuperables. Mantener cuotas y límites por organización, y un proceso de limpieza de objetos huérfanos que no borre medios referenciados por otras revisiones.

### Autosave remoto

Usar un intervalo breve de debounce para reducir solicitudes, pero mantener la última edición en memoria y en copia local recuperable. Enviar una versión esperada; si el servidor tiene una versión más reciente, devolver conflicto y ofrecer recuperación. No resolver todos los conflictos sobrescribiendo lo último que llegó.

Probar red lenta, desconexión, respuesta 500, cambio rápido de documento, dos pestañas y cierre inmediato después de escribir. `beforeunload` no garantiza que una petición termine; la estrategia debe funcionar sin confiar en ese evento como único guardado. Para colaboración simultánea real, diseñar un protocolo específico; un simple autosave no es colaboración.

### Compartir capturas o documentos

La entrega local permite descargar; compartir por enlace requiere backend y almacenamiento. Implementar subida explícita y un permiso de lectura acotado. Una ruta difícil de adivinar no sustituye control de acceso.

Para destinatarios autenticados, comprobar membresía antes de emitir una URL temporal. Para compartir con un externo mediante enlace secreto, usar token aleatorio de alta entropía, almacenar solo su hash, permitir revocación y caducidad, y explicar que cualquiera que reciba ese enlace podría acceder mientras sea válido. No llamarlo «solo para una persona» si no verifica identidad.

No publicar grabaciones por defecto. Añadir eliminación y retención; al revocar el enlace, impedir nuevas descargas y limitar la duración de URLs ya emitidas. Probar abrirlo fuera de la sesión, tras su expiración y después de revocarlo.

## 11. Conectar redes sociales de forma real

### Contrato del conector

Crear un adaptador por proveedor con capacidades explícitas: conectar, descubrir cuentas, consultar permisos, validar formato, preparar medios, publicar, consultar resultado, sincronizar métricas y desconectar. No suponer que un único método de publicación cubre imágenes, carruseles, vídeo, Stories y todos los destinos.

La UI debe consultar las capacidades efectivas de la conexión: los controles incompatibles se deshabilitan con un motivo concreto. La capacidad depende del proveedor, tipo de cuenta, scopes concedidos, revisión de la app y formato del contenido.

El flujo OAuth debe usar un estado de un solo uso, vinculado a la sesión y al intento de conexión; PKCE cuando el proveedor lo admita o lo requiera. Canjear códigos en servidor, validar el callback y no registrar códigos o tokens. Tras conectar, consultar la identidad de la cuenta y pedir una asignación explícita de marca: no elegir automáticamente la primera cuenta que devuelva la API.

### Instagram y Meta

Usar las guías oficiales vigentes en el momento de implementar. Los flujos y nombres de permisos cambian: no copiar sin comprobación una lista antigua de scopes. Comprobar qué flujo ofrece actualmente Meta para la cuenta y qué requisitos tiene respecto a cuenta profesional, activos vinculados y revisión. La guía de publicación describe imágenes, vídeos, Reels y carruseles; exige que Meta pueda descargar el medio cuando lo procese. [Publicación oficial de Instagram](https://developers.facebook.com/documentation/instagram-platform/content-publishing).

Para una aplicación limitada a cuentas de prueba o roles de desarrollo pueden existir diferencias frente a una aplicación que incorpora cuentas de terceros. Revisar requisitos de acceso avanzado, verificación y App Review para cada permiso realmente utilizado. No prometer que pasar a modo público elimina esos requisitos.

La integración debe seguir el ciclo documentado por el proveedor: preparar recurso, esperar procesamiento cuando proceda, solicitar publicación y comprobar resultado. Persistir identificadores intermedios para continuar tras un fallo sin crear contenido duplicado. Revisar límites de publicación y caducidad de contenedores antes de reintentar.

Para suministrar medios desde almacenamiento privado, crear un mecanismo temporal que el proveedor pueda descargar sin las cookies del usuario. Mantener el recurso accesible durante todo el procesamiento y retirarlo según la política definida. No exponer un bucket completo para resolver este requisito.

### Otras redes y YouTube

Añadir cada red como una integración independiente. Registrar sus tipos de cuenta admitidos, scopes, formatos, cuotas, revisión y operaciones soportadas. No mostrar un logotipo de «conectado» solo porque el usuario guardó un enlace a su perfil.

En Google, el flujo de servidor obtiene autorización y canjea el código para realizar llamadas en nombre del usuario; conservar tokens de renovación de forma segura cuando correspondan y manejar revocaciones. Registrar callbacks exactos por entorno. [OAuth de servidor de Google](https://developers.google.com/identity/protocols/oauth2/web-server).

La biblioteca actual de YouTube no necesita esa integración para guardar enlaces. Mantenerla utilizable aunque Carlos decida no dar acceso a su canal.

### Webhooks y sincronización

Un webhook es una notificación entrante del proveedor, no una prueba automática de identidad. Verificar firma y cuerpo original según su documentación; limitar tamaño, deduplicar eventos y rechazar mensajes inválidos. Confirmar recepción rápidamente y procesar en una cola si el trabajo puede tardar.

No depender únicamente de webhooks. Ejecutar reconciliación periódica para descubrir eventos perdidos, cambios hechos fuera de Cerebral y publicaciones cuyo resultado quedó incierto. Guardar cursores, marcas de agua y ventanas de consulta; reanudar después de errores sin descargar todo el histórico cada vez.

## 12. Programación que funcione con el navegador cerrado

La programación de producción necesita un servicio de tareas, no `setTimeout` dentro de una pestaña. La interfaz prepara y autoriza una intención; el servidor la guarda y un trabajador la ejecuta cuando corresponda.

### Fechas y zona horaria

Guardar el instante de ejecución en UTC y conservar la zona IANA elegida, como `Europe/Madrid`, junto a la hora local que vio Carlos. Al cambiar una fecha, recalcular con una biblioteca que conozca horario de verano. Para horas repetidas o inexistentes, pedir una elección clara o mostrar la regla aplicada. No usar la zona del servidor como si fuera la del negocio.

Distinguir «publicar a las 10:00 locales cada lunes» de «publicar cada 168 horas». Son recurrencias distintas cuando cambia el horario estacional. Si se permite recurrencia, almacenar la regla y generar ocurrencias con identificadores estables.

### Máquina de estados propuesta

`draft → scheduled → queued → processing → published`

Estados adicionales: `cancelled`, `failed`, `needs_reconnect` y `unknown_result`. La confirmación manual de la entrega local permanece separada. Cada destino de una publicación tiene su propio estado; el éxito de Instagram no implica éxito en otra red.

Solo el servidor puede pasar a `published` después de confirmar un identificador de publicación del proveedor. Una respuesta 202 o la creación de un contenedor no bastan. Una pérdida de conexión después de enviar requiere reconciliación, no repetir inmediatamente la publicación.

### Idempotencia y concurrencia

Crear una clave única por destino y versión del contenido autorizado. La base debe impedir dos trabajos activos para la misma intención. Reclamar trabajos en transacción con bloqueo o lease, plazo de expiración y un contador de intentos. Un trabajador que cae no debe dejar una publicación bloqueada para siempre.

Antes de llamar al proveedor, registrar el intento. Después, persistir resultado y estado juntos cuando sea posible. Si el proveedor admite claves de idempotencia, usarlas; si no, diseñar reconciliación con sus identificadores. No afirmar garantía absoluta de «exactamente una vez» cuando el sistema externo no la ofrece.

Reintentar solo errores recuperables, con espera creciente, variación aleatoria y respeto a `Retry-After`. Un permiso revocado necesita reconexión; un vídeo incompatible necesita edición; ninguno se arregla repitiendo cien veces. Tras un límite, mover el trabajo a una cola de errores revisable.

Al cancelar, comprobar si ya se está enviando. Si la publicación existe fuera, cancelarla en la cola no la borra de la red. Mostrar la situación real y no eliminar contenido externo sin una acción explícita.

### Planificador y monitorización

Elegir un único planificador y un mecanismo de trabajos compatible con su precisión y duración. Vercel documenta que una tarea cron puede solaparse o entregarse más de una vez; proteger el endpoint y diseñarlo de forma idempotente. Revisar frecuencia y límites del plan contratado antes de ofrecer publicación al minuto. [Gestión de cron de Vercel](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs).

Registrar latencia desde la hora prevista, tasa de errores, trabajos atascados, expiraciones de conexión y retraso de sincronización. No incluir textos completos ni tokens en logs técnicos. Añadir una vista de incidencias que permita reintentar con contexto y conserve auditoría.

## 13. Guía para Claude con Computer Use

Este apartado prepara una futura sesión del agente de Carlos. Computer Use ayuda a configurar paneles; no reemplaza las APIs de publicación ni sus permisos. Los nombres exactos de menús pueden cambiar: inspeccionar la pantalla actual y seguir documentación oficial, sin hacer clic a ciegas siguiendo coordenadas antiguas.

### Antes de abrir cuentas

1. Leer esta guía y comprobar la versión del código que se va a conectar.
2. Crear una lista privada de servicios necesarios, propietario y estado, sin copiar contraseñas.
3. Confirmar que el navegador está en el perfil de Carlos y que cada proyecto nuevo pertenece a su organización.
4. Separar pruebas y producción. Los callbacks, dominios y credenciales deben corresponder al entorno correcto.
5. Preparar en código las rutas de OAuth y su verificación antes de configurar URLs en el proveedor. No inventar un callback que responda 404.

### Acceso y secretos

Carlos inicia sesión, resuelve CAPTCHA, passkeys o segundo factor cuando sea necesario. El agente debe usar el mecanismo seguro de su entorno para entregar control o introducir credenciales guardadas. No pedir que pegue una contraseña, token, código de recuperación o secreto de app en el chat.

Al crear un secreto, guardarlo directamente en el gestor de secretos o variables del proyecto autorizado. Evitar capturas de la pantalla que lo muestra. Si la herramienta no ofrece un canal seguro, entregar ese paso a Carlos y continuar cuando confirme que quedó configurado, sin solicitar el valor.

### Conectar Instagram paso a paso

1. Abrir la documentación oficial de Instagram y verificar el flujo de autorización vigente que cumple el caso de Carlos.
2. Confirmar que la cuenta que se desea conectar tiene el tipo requerido y que Carlos administra los activos necesarios. No cambiar una cuenta personal a profesional sin que Carlos elija ese cambio.
3. Crear o seleccionar una app propia en el panel del proveedor. Leer propietario y entorno antes de modificarla.
4. Configurar dominios, callback exacto, política de privacidad y ruta de eliminación de datos que existan realmente. Una URL de ejemplo no sirve para revisión.
5. Añadir solamente los permisos necesarios para lectura, publicación y analítica que se implementarán. Documentar para qué se utiliza cada uno.
6. Guardar los secretos de la app por el canal seguro. Verificar únicamente su presencia y uso, nunca imprimir su valor.
7. Conectar una cuenta de prueba mediante el botón de Cerebral y completar el consentimiento en el proveedor.
8. Confirmar en Cerebral el nombre de la cuenta, capacidades y marca asignada. No registrar el token como evidencia.
9. Probar lectura y sincronización; confirmar que los datos corresponden a esa cuenta.
10. Preparar una pieza inocua de prueba. Carlos debe aprobar texto, medio, destino y momento antes del envío externo si no ha dado ya esa autorización concreta.
11. Publicar, obtener el identificador real, abrir el enlace y comprobar el contenido. Anotar fecha y resultado sin incluir datos privados en el repo público.
12. Probar desconexión y bloqueo de trabajos pendientes. Preparar la revisión de la app si se van a incorporar cuentas fuera del ámbito de pruebas.

### Configurar las cuentas de producto

Para la base de datos, crear primero el proyecto de desarrollo de la opción elegida y probar aislamiento. Para Vercel, usar el ámbito de Carlos y revisar el repositorio exacto. Para almacenamiento, mantener recursos privados. No reutilizar claves de otro producto aunque el agente pueda verlas en el entorno.

Si un proveedor pide pagar, publicar una app, aceptar condiciones de negocio o cambiar propiedad, presentar a Carlos la acción y su coste o alcance antes de confirmarla. Los errores de permisos se corrigen por el flujo oficial; no automatizar otro navegador o usar otra cuenta para eludirlos.

### Entrega de cada sesión del agente

Anotar qué quedó configurado, qué se probó, qué depende de revisión externa y qué falta. Diferenciar «credenciales guardadas», «OAuth completado», «lectura verificada» y «publicación verificada». Evitar «todo conectado» si solo se vio un botón verde.

## 14. Vercel y despliegue automático en la cuenta de Carlos

El repositorio público contiene código y documentación. Eso no demuestra que esté vinculado a un proyecto de Vercel. No debe enlazarse a la cuenta del desarrollador que prepara esta entrega. El destino de producción es un proyecto propiedad de Carlos o del equipo que él indique.

La integración Git de Vercel permite generar despliegues desde cambios del repositorio y previews de ramas; la rama de producción determina qué cambios van al entorno principal. Revisar configuración y permisos de la integración antes de activarla. [Vercel con Git](https://vercel.com/docs/git).

Procedimiento para Carlos o su agente:

1. Entrar en Vercel con Carlos y seleccionar su ámbito antes de importar.
2. Conceder a la integración Git acceso al repositorio necesario. Si ya hay un proyecto vinculado, inspeccionarlo en lugar de crear un duplicado.
3. Importar este repositorio con el framework detectado y la raíz que contiene `package.json`.
4. Usar `npm run build` y una versión de Node compatible con el proyecto: mínimo 22.13 por PDF.js; Node 24 es una opción compatible. Mantener el lockfile.
5. Configurar variables por entorno. La interfaz local puede desplegarse sin backend; al añadirlo, producción y preview deben usar recursos separados.
6. Elegir rama de producción y decidir cuándo habilitar auto-deploy. Una subida de código puede publicar automáticamente una vez activado; proteger esa rama y exigir comprobaciones.
7. Hacer una preview, probar rutas directas, recarga, editores, tema y navegación móvil.
8. Vincular el dominio propio si Carlos lo desea y actualizar callbacks OAuth y URLs de autenticación con sus direcciones definitivas.
9. Verificar qué commit está desplegado y que el proyecto sigue en el ámbito de Carlos.
10. Hacer una modificación inocua autorizada en una rama de prueba y comprobar que la integración genera su preview. No deducirlo solo de que GitHub acepte un push.

No copiar una carpeta `.vercel` de otra máquina: puede vincular el checkout al proyecto equivocado. Si se usa CLI, verificar cuenta, equipo, proyecto y entorno antes de desplegar. Los valores de configuración privada no deben terminar en el repo.

Un rollback del frontend no revierte automáticamente una migración de base de datos. Diseñar cambios de esquema compatibles hacia atrás, tomar copias y probar restauración. Tras publicar una nueva versión de un formato local, preservar o migrar datos anteriores; no reinicializar almacenes para que desaparezcan errores.

## 15. Migrar los datos locales de Carlos

La importación al backend debe ser una operación explícita desde una sesión autenticada. Nunca subir automáticamente todo el navegador de cualquier visitante al crear una cuenta.

1. Inventariar espacio editorial, documentos, pizarras, Stories, medios y biblioteca YouTube.
2. Exportar las colecciones y blobs que existan. Contar entidades y tamaños.
3. Validar formato, versión, pertenencia y referencias; detectar medios ausentes.
4. Ofrecer un resumen con destino, cantidades y política de duplicados.
5. Crear identificadores remotos y un mapa desde identificadores locales.
6. Subir medios y verificar que se pueden leer con autorización antes de asociarlos.
7. Importar entidades por dependencias dentro de transacciones razonables.
8. Comparar conteos, abrir muestras y verificar escenas, títulos y etiquetas.
9. Marcar la importación mediante una clave idempotente para poder reanudarla.
10. Mantener la copia local hasta confirmar que la recuperación remota funciona.

No importar ejemplos retirados. No deduplicar documentos solo por título; dos documentos pueden llamarse igual. La migración no está completa si el texto aparece pero faltan imágenes, posiciones de pizarra o escenas de Stories.

## 16. Comprobaciones antes de dar cada módulo por terminado

Marcar cada prueba con commit, entorno y resultado. «Pendiente» y «no aplicable» son resultados válidos; no sustituirlos por una casilla de éxito.

| Módulo | Prueba local mínima | Prueba adicional para producción |
| --- | --- | --- |
| Inicio | Sala sin agentes ajenos; negocio activo consistente | Contadores con datos y zona horaria correctos |
| Negocios y marcas | Crear, editar, seleccionar y recargar | Permisos, relaciones y aislamiento entre organizaciones |
| Agentes | Crear ficha propia y recuperarla | Ejecución solo si existe servicio y permiso explícito |
| Equipo | Guardar ficha sin simular invitación | Invitación, aceptación, roles y revocación verificadas |
| Vídeo | Guardar recursos propios | Acceso privado y ejecución segura si se añade |
| Calendario | Crear plan, cambiar fecha y recargar | Ejecutar con navegador cerrado, cambio horario y cancelación |
| Publicaciones | Borrador y enlace de publicación manual diferenciados | Resultado confirmado por API y reintento sin duplicado |
| Feed | Filtro de marca y orden editorial conservados | Importación real sin mezclar borradores ni duplicar medios |
| Stories | Guardar, reabrir y exportar escenas | Compatibilidad y publicación de formatos admitidos |
| Hooks | Guardar hipótesis y variantes | Métricas reales, cobertura y límites del experimento |
| Analítica | Demo o datos manuales identificados | Fuente, retraso, periodos y métricas verificadas |
| Documentos | Último cambio sobrevive a salida y recarga | Offline, conflicto entre pestañas y autorización |
| Pizarras | Mover, dibujar, salir y recuperar escena | Medios, revisiones y bloqueo de sobrescritura vacía |
| Captura | Permiso, iniciar, detener y descargar archivo reproducible | Subida opcional, acceso privado, revocación y retención |
| YouTube | Crear, etiquetar, editar y eliminar enlace propio | OAuth solo para funciones privadas realmente implementadas |
| Ajustes | Tema persiste y demo se retira selectivamente | Cuenta real, sesión, recuperación y cierre verificados |
| Exportaciones | Archivo legible y cobertura conocida | Restauración comprobada, versiones y medios completos |

### Comprobaciones transversales

- Ejecutar tipos, lint, pruebas disponibles y build con dependencias del lockfile.
- Revisar escritorio y móvil; probar teclado, foco, diálogos, cierre y desplazamiento.
- Confirmar que no hay rutas de módulos excluidos ni enlaces a instalaciones de otra persona.
- Buscar secretos, correos personales, IDs de proyectos, rutas de máquinas y URLs privadas antes de publicar el repo.
- Probar recarga directa en cada ruta y navegación atrás/adelante.
- Probar almacenamiento lleno o no disponible, JSON inválido y ficheros grandes.
- Probar credenciales caducadas, permisos revocados, límites de proveedor y red interrumpida.
- Revisar que mensajes de éxito correspondan a una confirmación persistida.
- Medir peso de editores y cargarlos bajo demanda si no se usan en la pantalla inicial.
- Comprobar copias y recuperación en un entorno separado, no sobre los datos reales.

## 17. Qué significa «listo»

**Demostración operativa local:** los recorridos implementados funcionan y conservan datos en el mismo navegador; los ejemplos son reconocibles y se pueden retirar; las limitaciones de integraciones están claras. No equivale a multiusuario ni a automatización externa.

**Beta privada:** acceso real, aislamiento, persistencia remota, medios privados, exportación y restauración probadas. Una cuenta social de prueba funciona de extremo a extremo y los fallos son visibles. La publicación puede seguir restringida a cuentas y formatos concretos.

**Producción:** además de lo anterior, permisos y revisiones de proveedores resueltos, trabajos fiables con reconciliación, monitorización, recuperación, rotación de secretos y un responsable de operación. La cobertura de cada red y formato está documentada. No es necesario soportar todas las redes para salir, pero sí describir con precisión cuáles funcionan.

## 18. Pendientes priorizados para el siguiente agente

| Prioridad | Entrega concreta | Criterio de aceptación |
| --- | --- | --- |
| P0 | Inventario de capacidades del commit recibido | Ningún botón atribuye una integración inexistente |
| P0 | Verificación de privacidad del repo público | Sin datos, medios, secretos o identificadores personales de origen |
| P0 | Copia completa y retirada selectiva de demo | Datos reales de control sobreviven y demo no reaparece |
| P0 | Elegir backend y cuenta propietaria | Una fuente de verdad y recursos de Carlos |
| P1 | Autenticación y organizaciones | Dos usuarios aislados superan pruebas negativas |
| P1 | Migración de documentos, pizarras y medios | Conteos y contenido recuperados tras cambio de dispositivo |
| P1 | Vercel de Carlos e integración Git | Commit y ámbito verificados; preview automática comprobada |
| P1 | Primera conexión social | Identidad, permisos, lectura y desconexión comprobadas |
| P2 | Primera publicación real | Aprobación, envío, ID y enlace verificados |
| P2 | Cola y programación | Navegador cerrado, reintento, cancelación y reconciliación probados |
| P2 | Analítica y feed conectados | Cobertura y última sincronización visibles |
| P2 | Compartir capturas por enlace | Subida explícita, caducidad y revocación verificadas |
| P3 | Más redes, Stories avanzadas y colaboración | Pruebas independientes por capacidad, sin promesas genéricas |
| P3 | Ejecución de agentes y automatizaciones | Servicio separado, límites y auditoría de acciones |

## 19. Instrucción inicial para el agente de Carlos

Puedes entregar este encargo al siguiente agente:

> Lee README.md, docs/continuidad.md y el código del commit recibido. Trabaja únicamente en Cerebral Carlos y en servicios propiedad de Carlos. Primero verifica la entrega local y enumera capacidades reales y pendientes. Conserva los datos que Carlos haya creado y retira solo ejemplos identificados como demo tras exportar. Propón una sola opción de backend, Supabase o Neon con identidad y almacenamiento definidos. Implementa autenticación, organizaciones y aislamiento antes de conectar cuentas sociales. Usa documentación oficial actual para OAuth, permisos y publicación. Configura Vercel dentro del ámbito de Carlos y verifica la integración Git. No copies credenciales, datos ni conexiones de otra instalación. No publiques contenido externo ni cambies cuentas sin la autorización correspondiente. Mantén este manual actualizado con rutas reales y pruebas del commit final. Entrega por fases comprobadas, distinguiendo local, conectado y producción.

## 20. Fuentes y mantenimiento

Referencias oficiales consultadas para preparar la continuidad. Volver a comprobar requisitos antes de configurar proveedores; esta guía no fija de por vida nombres de menús, límites, scopes ni planes comerciales.

- [Cambios de Supabase](https://supabase.com/changelog).
- [Políticas por fila de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).
- [Seguridad de almacenamiento de Supabase](https://supabase.com/docs/guides/storage/security/access-control).
- [Conexiones agrupadas de Neon](https://neon.com/docs/connect/connection-pooling).
- [Despliegues Git de Vercel](https://vercel.com/docs/git).
- [Operación de cron de Vercel](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs).
- [Publicación de Instagram](https://developers.facebook.com/documentation/instagram-platform/content-publishing).
- [Autenticación de YouTube](https://developers.google.com/youtube/data/guides/authentication).
- [OAuth de servidor de Google](https://developers.google.com/identity/protocols/oauth2/web-server).

Cada cambio de integración debe actualizar el estado del módulo, las variables necesarias por nombre, las rutas reales y las pruebas. No incluir tokens, IDs privados, datos de prueba reales ni enlaces de acceso temporal en este documento público.
