# Cerebral Carlos

Espacio de trabajo para organizar marcas, agentes y contenido orgánico. Incluye calendario editorial, publicaciones, feed, Stories, tests de hooks, analítica, documentos, pizarras, captura de pantalla y biblioteca de YouTube.

**Estado:** aplicación con operaciones y persistencia local en el navegador. Las cuentas de usuario, sincronización entre dispositivos, publicación automática, conexiones sociales y enlaces privados compartidos requieren el backend descrito en la [guía de continuidad](docs/continuidad.md). Desplegar la interfaz no activa esas integraciones.

## Desarrollo

Desde la carpeta del proyecto, con Node.js 22.13 o superior y npm. PDF.js fija ese mínimo; Node.js 24 es una opción compatible para el desarrollo y Vercel:

```bash
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3187
```

Abrir [Cerebral Carlos local](http://127.0.0.1:3187). Consultar `package.json` para los comandos disponibles de tipos, lint, pruebas y compilación antes de entregar cambios.

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run guardarrailes
```

## Primer uso

1. Crear los negocios y marcas de Carlos.
2. Añadir sus agentes y equipo; las fichas locales no ejecutan agentes ni invitan usuarios.
3. Probar documentos, pizarras y borradores, recargar y comprobar la persistencia.
4. Exportar los datos antes de retirar ejemplos o cambiar de navegador y dominio.
5. Retirar solo registros demo. No vaciar todo el almacenamiento del sitio.

La sala de agentes y la biblioteca de YouTube empiezan sin contenido personal heredado. Los datos demo de otros módulos se identifican como ejemplos. Una publicación planificada localmente no se envía a ninguna red; la confirmación manual se distingue de una publicación mediante API.

## Datos y despliegue

Los datos locales dependen del origen web y del perfil del navegador. Las exportaciones JSON del espacio no deben darse por copia completa de todos los medios y editores. Revisar la cobertura en la guía antes de migrar.

El destino de despliegue es la cuenta o equipo de Vercel de Carlos. Importar el repositorio allí y comprobar su integración Git; este código no acredita que el auto-deploy esté vinculado. No añadir secretos al repositorio público ni copiar configuraciones de otra instalación.

## Continuar el proyecto

La [guía completa para el siguiente agente](docs/continuidad.md) incluye:

- Recorrido por módulos y límites reales de la versión local.
- Retirada selectiva de demo y migración de datos.
- Elección entre Supabase o Neon, autenticación y aislamiento multiusuario.
- Medios privados, autosave, grabación local y futuros enlaces compartidos.
- OAuth, Instagram, YouTube, programación fiable y analítica.
- Configuración asistida con Computer Use y despliegue en Vercel de Carlos.
- Pruebas por módulo, criterios de producción y pendientes priorizados.
