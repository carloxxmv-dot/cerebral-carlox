"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Download, Upload, LogOut, KeyRound, Link2, Unlink } from "lucide-react";
import { Button, PageHeader, askConfirm } from "@/components/bc";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAuthSession } from "./auth-context";
import {
  DEFAULT_BRAND_COLOR,
  parseWorkspace,
  removeDemo,
  uid,
  validTimezone,
  type Brand,
} from "@/lib/local/model";
import {
  download,
  updateWorkspace,
  useWorkspace,
  getRawWorkspaceBackup,
  replaceWorkspace,
} from "@/lib/local/store";
import { Empty, ErrorMessage, Field, Modal, Notice } from "./ui";
export default function SettingsPage() {
  const router = useRouter(),
    { user, configured } = useAuthSession(),
    w = useWorkspace(),
    [brand, setBrand] = useState<Brand | null>(null),
    [error, setError] = useState(""),
    [name, setName] = useState<string | null>(null),
    [saved, setSaved] = useState(""),
    [signingOut, setSigningOut] = useState(false),
    [connections, setConnections] = useState<
      Array<{
        id: string;
        brand_id: string;
        brand_name: string;
        provider: string;
        account_id: string;
        account_username: string;
        account_type: string;
        token_expires_at: string | null;
        status: string;
        last_error: string | null;
      }>
    >([]),
    [igConfigured, setIgConfigured] = useState<boolean | null>(null),
    [igEncryptionReady, setIgEncryptionReady] = useState(true),
    [igRedirectUri, setIgRedirectUri] = useState(""),
    [loadingConnections, setLoadingConnections] = useState(false),
    [connectBrandId, setConnectBrandId] = useState(""),
    [socialError, setSocialError] = useState(""),
    [socialSaved, setSocialSaved] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const loadConnections = useCallback(async () => {
    setLoadingConnections(true);
    try {
      const res = await fetch("/api/social/connections", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        connections?: Array<{
          id: string;
          brand_id: string;
          brand_name: string;
          provider: string;
          account_id: string;
          account_username: string;
          account_type: string;
          token_expires_at: string | null;
          status: string;
          last_error: string | null;
        }>;
        providers?: {
          instagram?: {
            configured?: boolean;
            encryptionConfigured?: boolean;
            redirectUri?: string;
          };
        };
      };
      setConnections(Array.isArray(data.connections) ? data.connections : []);
      setIgConfigured(Boolean(data.providers?.instagram?.configured));
      setIgEncryptionReady(Boolean(data.providers?.instagram?.encryptionConfigured ?? true));
      setIgRedirectUri(data.providers?.instagram?.redirectUri ?? "");
    } catch (err) {
      void err;
    } finally {
      setLoadingConnections(false);
    }
  }, []);

  useEffect(() => {
    if (w.brands.length > 0 && !connectBrandId) {
      setConnectBrandId(w.selectedBrandId || w.brands[0].id);
    }
  }, [w.brands, w.selectedBrandId, connectBrandId]);

  useEffect(() => {
    if (!user) return;
    void loadConnections();
  }, [user, loadConnections]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("social") === "instagram") {
      const status = params.get("status");
      const username = params.get("username");
      const reason = params.get("reason");
      if (status === "connected") {
        const msg = username
          ? `Instagram conectado correctamente (@${username}).`
          : "Instagram conectado correctamente.";
        setSaved(msg);
        setSocialSaved(msg);
        setSocialError("");
        void loadConnections();
      } else if (status === "error") {
        const errMsg = reason || "No se pudo completar la conexión con Instagram.";
        setError(errMsg);
        setSocialError(errMsg);
      }
      window.history.replaceState({}, "", "/ajustes");
    }
  }, [loadConnections]);
  const demoCount = [
    ...w.agents,
    ...w.skills,
    ...w.posts,
    ...w.hooks,
    ...w.metrics,
    ...w.brands,
  ].filter((e) => e.isDemo).length;
  const remove = async (b: Brand) => {
    if (
      await askConfirm({
        title: `¿Eliminar ${b.name}?`,
        message:
          "Se eliminarán también sus publicaciones, tests y métricas locales. Descarga una copia primero si quieres conservarlos.",
        danger: true,
        confirmLabel: "Eliminar marca",
      })
    ) {
      try {
        updateWorkspace((d) => ({
          ...d,
          brands: d.brands.filter((x) => x.id !== b.id),
          selectedBrandId: d.selectedBrandId === b.id ? "" : d.selectedBrandId,
          posts: d.posts.filter((x) => x.brandId !== b.id),
          hooks: d.hooks.filter((x) => x.brandId !== b.id),
          metrics: d.metrics.filter((x) => x.brandId !== b.id),
        }));
      } catch (e) {
        setError((e as Error).message);
      }
    }
  };
  return (
    <>
      <PageHeader display title="Ajustes" />
      <ErrorMessage text={error} />
      {saved && <Notice>{saved}</Notice>}
      <div className="cc-split">
        <section className="cc-panel">
          <h2>Tu cuenta local</h2>
          <form
            className="cc-form mt-6"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                updateWorkspace((d) => ({
                  ...d,
                  displayName: (name ?? w.displayName).trim(),
                }));
                setSaved("Nombre guardado.");
              } catch (ex) {
                setError((ex as Error).message);
              }
            }}
          >
            <Field label="Nombre">
              <input
                className="cc-input"
                value={name ?? w.displayName}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={60}
              />
            </Field>
            <Button variant="primary" type="submit">
              Guardar nombre
            </Button>
          </form>
        </section>
        <section className="cc-panel">
          <h2>Conexiones</h2>
          <div className="cc-list-item">
            <div>
              <span>Cuenta y base de datos</span>
              {user?.email && <p className="cc-muted text-sm">{user.email}</p>}
            </div>
            <span className="cc-badge">
              {user ? "Conectada" : configured ? "Sin sesión" : "Sin conectar"}
            </span>
          </div>
          <div className="cc-list-item">
            <div>
              <span>Redes sociales</span>
              <p className="cc-muted text-sm">
                {connections.length > 0
                  ? `${connections.length} cuenta(s) vinculada(s)`
                  : igConfigured === false
                    ? "Falta configurar App ID y Secret de Meta en Vercel"
                    : "Instagram profesional por marca"}
              </p>
            </div>
            <span className="cc-badge">
              {connections.length > 0
                ? "Conectada"
                : igConfigured === false
                  ? "Pendiente Meta"
                  : loadingConnections
                    ? "Cargando…"
                    : "Sin conectar"}
            </span>
          </div>
          {user && (
            <div className="mt-4 space-y-3 border-t border-[var(--line)] pt-4">
              {socialError && <ErrorMessage text={socialError} />}
              {socialSaved && (
                <Notice>
                  {socialSaved}{" "}
                  <Link href="/redes/publicaciones" className="underline">
                    Ir a Publicaciones
                  </Link>
                </Notice>
              )}
              {w.brands.length > 0 ? (
                <div className="cc-actions items-end">
                  <div className="flex-1 min-w-[180px]">
                    <Field label="Marca a conectar con Instagram">
                      <select
                        className="cc-input"
                        value={connectBrandId}
                        onChange={(e) => setConnectBrandId(e.target.value)}
                      >
                        {w.brands.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    leading={<Link2 size={15} />}
                    disabled={!connectBrandId || igConfigured === false || !igEncryptionReady}
                    onClick={() => {
                      window.location.href = `/api/social/instagram/connect?brandId=${encodeURIComponent(connectBrandId)}`;
                    }}
                  >
                    Conectar Instagram
                  </Button>
                </div>
              ) : (
                <p className="cc-muted text-sm">
                  Crea primero una marca abajo en «Marcas y negocios» para poder conectarla a Instagram.
                </p>
              )}

              {igConfigured === false && (
                <p className="cc-muted text-sm">
                  Configura <code>INSTAGRAM_APP_ID</code> e <code>INSTAGRAM_APP_SECRET</code> en Vercel.
                  {igRedirectUri ? (
                    <>
                      {" "}
                      Callback OAuth: <code>{igRedirectUri}</code>
                    </>
                  ) : null}
                </p>
              )}

              {connections.length > 0 && (
                <div className="space-y-2">
                  {connections.map((conn) => {
                    const matchedBrand = w.brands.find((b) => b.id === conn.brand_id);
                    const expiresLabel = conn.token_expires_at
                      ? new Date(conn.token_expires_at).toLocaleDateString("es-ES")
                      : "";
                    return (
                      <div className="cc-list-item" key={conn.id}>
                        <div>
                          <strong>@{conn.account_username || conn.account_id}</strong>
                          <p className="cc-muted text-sm">
                            {matchedBrand?.name || conn.brand_name || "Marca"} · {conn.account_type || "Instagram"}
                            {expiresLabel ? ` · Renovar antes del ${expiresLabel}` : ""}
                          </p>
                        </div>
                        <div className="cc-actions">
                          <span className="cc-badge">{conn.status === "active" ? "Activa" : conn.status}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            leading={<Unlink size={14} />}
                            onClick={async () => {
                              const ok = await askConfirm({
                                title: `¿Desconectar @${conn.account_username || conn.account_id}?`,
                                message: "Se revocará y eliminará el token guardado en el servidor para esta marca.",
                                danger: true,
                                confirmLabel: "Desconectar",
                              });
                              if (!ok) return;
                              const res = await fetch(`/api/social/connections/${conn.id}`, {
                                method: "DELETE",
                              });
                              if (!res.ok) {
                                setError("No se pudo desconectar la cuenta.");
                                return;
                              }
                              setSaved("Cuenta desconectada.");
                              await loadConnections();
                            }}
                          >
                            Desconectar
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="cc-muted text-xs">
                Legal Meta:{" "}
                <Link href="/legal/privacidad" className="underline">
                  Política de privacidad
                </Link>{" "}
                ·{" "}
                <Link href="/legal/eliminacion-datos" className="underline">
                  Eliminación de datos
                </Link>
              </p>
            </div>
          )}
          {user ? (
            <div className="cc-actions mt-4">
              <Button
                variant="outline"
                size="sm"
                leading={<KeyRound size={15} />}
                onClick={() => router.push("/auth/nueva-clave")}
              >
                Cambiar contraseña
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={signingOut}
                leading={<LogOut size={15} />}
                onClick={async () => {
                  const supabase = createSupabaseBrowserClient();
                  if (!supabase) return;
                  setSigningOut(true);
                  const { error: signOutError } = await supabase.auth.signOut();
                  if (signOutError) {
                    setError(signOutError.message);
                    setSigningOut(false);
                    return;
                  }
                  router.push("/login");
                  router.refresh();
                }}
              >
                Cerrar sesión
              </Button>
            </div>
          ) : (
            <p className="cc-muted text-sm mt-4">
              {configured
                ? "Inicia sesión para gestionar tu cuenta."
                : "La instalación local no tiene autenticación. La guía de continuidad del repositorio describe la conexión de tus cuentas y tu base de datos."}
            </p>
          )}
        </section>
      </div>
      <section className="cc-section">
        <div className="cc-between mb-4">
          <h2 className="text-xl">Marcas y negocios</h2>
          <Button
            leading={<Plus size={16} />}
            onClick={() =>
              setBrand({
                id: uid(),
                isDemo: false,
                name: "",
                color: DEFAULT_BRAND_COLOR,
                handle: "",
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              })
            }
          >
            Añadir marca
          </Button>
        </div>
        {!w.brands.length ? (
          <Empty title="Cada marca tiene su propio contenido" />
        ) : (
          <div className="cc-panel">
            {w.brands.map((b) => (
              <div className="cc-list-item" key={b.id}>
                <div>
                  <h2>
                    <span
                      className="cc-brand-dot"
                      style={{ background: b.color }}
                    />
                    {b.name}
                  </h2>
                  <p>
                    {b.handle || "Sin nombre de perfil"} · {b.timezone}
                  </p>
                </div>
                <div className="cc-actions">
                  <Button variant="ghost" onClick={() => setBrand(b)}>
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={`Eliminar ${b.name}`}
                    onClick={() => void remove(b)}
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="cc-panel cc-section">
        <h2>Copias y demostración</h2>
        <p className="cc-muted text-sm mt-3 mb-6">
          La copia del espacio incluye marcas, publicaciones, agentes, skills,
          tests y métricas. Los archivos multimedia permanecen en este
          navegador; descarga las piezas y exporta documentos, pizarras y vídeos
          desde sus herramientas.
        </p>
        <div className="cc-actions">
          <Button
            leading={<Download size={16} />}
            onClick={() =>
              download(
                getRawWorkspaceBackup() || JSON.stringify(w, null, 2),
                "cerebral-espacio.json",
              )
            }
          >
            Exportar espacio
          </Button>
          <Button
            leading={<Upload size={16} />}
            onClick={() => file.current?.click()}
          >
            Importar espacio
          </Button>
          <Button
            variant="danger"
            disabled={!demoCount}
            onClick={async () => {
              if (
                await askConfirm({
                  title: "¿Eliminar datos de demostración?",
                  message: `Se eliminarán ${demoCount} fichas marcadas como demo. Tus datos propios se conservan.`,
                  danger: true,
                  confirmLabel: "Eliminar demo",
                })
              ) {
                try {
                  updateWorkspace(removeDemo);
                  setSaved("Demostración eliminada.");
                } catch (e) {
                  setError((e as Error).message);
                }
              }
            }}
          >
            Eliminar demo ({demoCount})
          </Button>
          <input
            hidden
            type="file"
            accept="application/json,.json"
            ref={file}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                if (f.size > 20 * 1024 * 1024)
                  throw new Error("El archivo supera 20 MB.");
                const imported = parseWorkspace(JSON.parse(await f.text()));
                if (
                  await askConfirm({
                    title: "¿Sustituir el espacio local?",
                    message: `La copia contiene ${imported.brands.length} marcas y ${imported.posts.length} publicaciones. Exporta antes el espacio actual para conservarlo.`,
                    confirmLabel: "Importar y sustituir",
                    danger: true,
                  })
                ) {
                  replaceWorkspace(imported);
                  setSaved("Espacio importado.");
                }
              } catch (ex) {
                setError((ex as Error).message);
              }
              e.target.value = "";
            }}
          />
        </div>
      </section>
      {brand && (
        <Modal title="Marca o negocio" onClose={() => setBrand(null)}>
          <form
            className="cc-form"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                if (!brand.name.trim()) throw new Error("Escribe un nombre.");
                if (!validTimezone(brand.timezone))
                  throw new Error(
                    "Escribe una zona horaria válida, por ejemplo Europe/Madrid.",
                  );
                updateWorkspace((d) => ({
                  ...d,
                  brands: [
                    ...d.brands.filter((b) => b.id !== brand.id),
                    { ...brand, name: brand.name.trim() },
                  ],
                  selectedBrandId: d.selectedBrandId || brand.id,
                }));
                setBrand(null);
                setError("");
              } catch (ex) {
                setError((ex as Error).message);
              }
            }}
          >
            <Field label="Nombre">
              <input
                autoFocus
                className="cc-input"
                required
                value={brand.name}
                onChange={(e) => setBrand({ ...brand, name: e.target.value })}
              />
            </Field>
            <Field label="Nombre de perfil">
              <input
                className="cc-input"
                value={brand.handle}
                onChange={(e) => setBrand({ ...brand, handle: e.target.value })}
                placeholder="@tumarca"
              />
            </Field>
            <div className="cc-form-grid">
              <Field label="Color">
                <input
                  type="color"
                  className="cc-input"
                  value={brand.color}
                  onChange={(e) =>
                    setBrand({ ...brand, color: e.target.value })
                  }
                />
              </Field>
              <Field label="Zona horaria">
                <input
                  className="cc-input"
                  required
                  value={brand.timezone}
                  onChange={(e) =>
                    setBrand({ ...brand, timezone: e.target.value })
                  }
                />
              </Field>
            </div>
            <ErrorMessage text={error} />
            <Button variant="primary" type="submit">
              Guardar marca
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
