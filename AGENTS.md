# Cerebral Carlos

- Trabajar en español. En este encargo usar exclusivamente Astra 6 alto o medio, sin Claude ni Opus.
- Leer `docs/plan.md`, `docs/mapa-funciones.md`, `docs/design/README.md` y `docs/continuidad.md` antes de cambiar módulos.
- La fuente visual Business Console fue autorizada para copia selectiva. Este repo público no contiene datos, cuentas, agentes personales, secretos ni infraestructura de origen; no incorporarlos.
- Modo local explícito. Guardar o planificar nunca puede presentar una publicación remota como realizada. Las integraciones deben responder con comprobantes del proveedor.
- Capa de datos en `src/lib/local`, UI en `src/components/workspace`, motores de editores en sus carpetas. Conservar los contratos al conectar el backend.
- Frontend hereda los tokens y patrones del contrato, con claro al inicio y sidebar negro. No sustituir editores operativos por maquetas.
- Antes de entregar: `npm run typecheck`, `npm run lint`, `npm test`, `npm run guardarrailes`, `npm run build`, `npm audit`, revisión escritorio/móvil independiente.
- `npm run dev -- --hostname 127.0.0.1 --port 3187` sirve solo en loopback. Dev usa `.next-dev`, build usa `.next`.
- Los assets PDF.js y Excalidraw se generan con `scripts/prepare-assets.mjs`, que ejecutan predev/prebuild. No versionar `node_modules`, env, `.vercel` ni assets generados.
- No conectar despliegues ni cuentas ajenas. Configurar Vercel, base de datos, OAuth y almacenamiento exclusivamente bajo las cuentas del propietario de esta instalación.
