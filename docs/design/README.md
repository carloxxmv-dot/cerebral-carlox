# Contrato de diseño de Cerebral Carlos

Superficie: Operar. Encargo autorizado el 3 de diciembre de 2026: reproducir la experiencia de Business Console con sus herramientas, una sala isométrica vacía y contenido propio. No se crea una identidad visual genérica nueva.

## Fuentes de verdad

- Tokens de color, densidad y retícula: `src/app/globals.css` y `tailwind.config.ts`.
- Adaptación Carlos, composición y estados responsive: `src/app/workspace.css`.
- Controles compartidos heredados: `src/components/bc/`.
- Formularios y diálogos del espacio local: `src/components/workspace/ui.tsx`.

## Mundo visual

Lienzo blanco `--surface-canvas`, panel `#F5F5F7`, sidebar permanente `#0C0C0C`. La selección usa superficie, texto y acento naranja discreto; no métricas de ingresos ni anuncios. Sidebar de 240 px, contenedor de 1504 px, márgenes de 32 px escritorio y 16 px móvil. A 1023 px la navegación se convierte en cajón, con inert cuando está cerrado y foco contenido cuando abre.

Geist autoalojada para interfaz y títulos; Geist Mono para fragmentos de terminal y código. Quedora comercial del original se excluye por no contar con una licencia de redistribución pública verificada. Cuerpo 16 px, controles 15–16 px, metadatos 14 px; navegación secundaria compacta de 13–14 px heredada. Título principal mediante PageHeader display, 32/40 px. Escala de espacio 4/8, radio de controles 8 px, paneles 12 px. Sin sombras decorativas en paneles.

El botón App mode activa las variables oscuras de la misma interfaz. No instala una aplicación nativa. El cerebro usa Lucide Brain y dos destellos de opacidad, sin movimiento en hover; reduced-motion detiene los destellos. El pie dice «Manteca, coño», por encargo.

## Excepciones funcionales heredadas

- Stories Builder conserva explícitamente la estética Instagram, paletas del lienzo, degradados y efectos de texto que el usuario puede exportar. Los fondos y filtros son contenido creado, no decoración del shell. Se conservan sus selectores y herramientas completos.
- Feed representa un perfil social y su cuadrícula. Los archivos proceden solo de la biblioteca local del usuario.
- Documentos representan papel A4 blanco, tipografía elegida en el documento, tablas, citas, saltos de página y guías. El borde de una cita no es una franja decorativa de una tarjeta. El token `--doc-page-shadow` separa las páginas.
- Pizarras usan el lienzo y herramientas oficiales de Excalidraw. Sus fuentes se preparan localmente desde el paquete instalado.
- La sala reutiliza geometría y objetos del motor original con composición vacía, sin personajes, nombres del equipo ni trofeo comercial. No usa imágenes personales.

## Accesibilidad y estados

Foco visible azul, etiquetas persistentes en campos, mensajes de error con role alert y estados con role status. Selector de marca en cabecera, filtros con nombres accesibles. Vacíos sin datos simulados. Modales nativos contienen foco, Escape los cierra; los diálogos de confirmación BC exigen una decisión. Ninguna acción dice «publicado» por pulsar guardar: únicamente «Publicado manual» tras aportar un enlace real.

## Guardarraíles

El comprobador incluye archivos sin seguimiento Git, necesario para un repositorio inicialmente vacío. No examina los assets generados de PDF.js/Excalidraw ni archivos automáticos de Next. Excepciones por regla acotadas: FE-05/06 en Stories por la reproducción solicitada; FE-08 en citas del contenido de documentos/notas; FE-10 en paletas del editor y componentes de señal originales. El resto de avisos de heredados se revisa visualmente y se registra en la verificación. No desactiva reglas globalmente.
