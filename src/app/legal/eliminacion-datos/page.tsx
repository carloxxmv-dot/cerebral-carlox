import Link from "next/link";

export const metadata = {
  title: "Eliminación de datos · CMV Console",
  description: "Instrucciones y estado de solicitudes de eliminación de datos para integraciones con Meta.",
};

export default async function DataDeletionPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const code = typeof params.code === "string" ? params.code.trim() : "";

  return (
    <main className="cc-auth-shell">
      <div className="cc-panel space-y-4 max-w-3xl w-full p-6 md:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
          <div>
            <span className="cc-badge">Meta Platform Compliance</span>
            <h1 className="text-2xl font-semibold mt-2">Eliminación de datos de usuario</h1>
            <p className="cc-muted text-sm mt-1">
              CMV Console · Procedimiento oficial de revocación y borrado
            </p>
          </div>
          <Link href="/" className="cc-btn cc-btn-secondary text-sm">
            Volver a la app
          </Link>
        </div>

        {code ? (
          <div className="cc-panel p-4 space-y-1 border border-[var(--line)]">
            <p className="text-sm font-medium">Solicitud de eliminación registrada</p>
            <p className="text-sm cc-muted">
              Código de confirmación: <code>{code}</code>
            </p>
            <p className="text-sm">
              Los tokens cifrados y las conexiones asociadas a tu identificador de cuenta en CMV Console se
              eliminan de forma automática al recibir la notificación firmada de Meta.
            </p>
          </div>
        ) : null}

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Opción 1: Desde CMV Console</h2>
          <ol className="list-decimal pl-5 text-sm space-y-1">
            <li>Inicia sesión en CMV Console.</li>
            <li>Entra en Ajustes → Conexiones → Redes sociales.</li>
            <li>Pulsa en Desconectar junto a la cuenta de Instagram vinculada para borrar su token y metadatos.</li>
          </ol>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Opción 2: Desde Instagram o Meta</h2>
          <ol className="list-decimal pl-5 text-sm space-y-1">
            <li>Abre tu cuenta de Instagram → Configuración y actividad → Permisos de sitios web y aplicaciones.</li>
            <li>Selecciona CMV Console y pulsa Eliminar o Solicitar eliminación de datos.</li>
            <li>
              Meta enviará una petición firmada a nuestro endpoint{" "}
              <code>/api/social/instagram/data-deletion</code> y te mostrará un código de confirmación.
            </li>
          </ol>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Más información</h2>
          <p className="text-sm leading-relaxed">
            Consulta también nuestra{" "}
            <Link href="/legal/privacidad" className="underline">
              Política de privacidad
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
