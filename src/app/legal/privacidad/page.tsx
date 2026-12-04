import Link from "next/link";

export const metadata = {
  title: "Política de privacidad · CMV Console",
  description: "Información sobre el tratamiento de datos y conexiones sociales en CMV Console.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="cc-auth-shell">
      <div className="cc-panel space-y-4 max-w-3xl w-full p-6 md:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
          <div>
            <span className="cc-badge">Documentación legal</span>
            <h1 className="text-2xl font-semibold mt-2">Política de privacidad</h1>
            <p className="cc-muted text-sm mt-1">
              CMV Console · Última actualización: 4 de diciembre de 2026
            </p>
          </div>
          <Link href="/" className="cc-btn cc-btn-secondary text-sm">
            Volver a la app
          </Link>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">1. Responsable y finalidad</h2>
          <p className="text-sm leading-relaxed">
            CMV Console es un espacio de trabajo privado para la organización, planificación editorial y
            publicación de contenido en redes sociales vinculadas por su titular. Los datos tratados se
            utilizan exclusivamente para autenticar la sesión del usuario, almacenar sus documentos de trabajo y
            ejecutar las acciones de conexión y publicación autorizadas expresamente.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">2. Datos recopilados al conectar Instagram</h2>
          <p className="text-sm leading-relaxed">
            Cuando conectas una cuenta profesional de Instagram mediante el flujo oficial de Meta (Instagram
            API with Instagram Login), CMV Console solicita únicamente los permisos{" "}
            <code>instagram_business_basic</code> e <code>instagram_business_content_publish</code>.
          </p>
          <ul className="list-disc pl-5 text-sm space-y-1">
            <li>Identificador de cuenta profesional, nombre de usuario y tipo de cuenta.</li>
            <li>Token de acceso cifrado en servidor mediante AES-256-GCM antes de guardarse en base de datos.</li>
            <li>Registros técnicos de publicación (estado, identificador remoto y enlace permanente de la publicación).</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">3. Seguridad y no cesión a terceros</h2>
          <p className="text-sm leading-relaxed">
            CMV Console no vende, alquila ni comparte credenciales ni contenidos privados con terceros. Los tokens
            de acceso permanecen cifrados en el servidor y nunca se exponen al navegador del cliente ni en
            repositorios públicos.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">4. Conservación y eliminación</h2>
          <p className="text-sm leading-relaxed">
            Puedes revocar la conexión y eliminar los tokens almacenados en cualquier momento desde el apartado{" "}
            <strong>Ajustes → Conexiones</strong> de CMV Console, desde la configuración de tu cuenta de
            Instagram o siguiendo las instrucciones indicadas en{" "}
            <Link href="/legal/eliminacion-datos" className="underline">
              Eliminación de datos
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
