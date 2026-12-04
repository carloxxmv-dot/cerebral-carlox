"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Brain, KeyRound, Mail } from "lucide-react";
import { Button } from "@/components/bc";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ErrorMessage, Field, Notice } from "./ui";

type LoginMode = "password" | "magic" | "recovery";

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  return raw;
}

export default function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNext(searchParams.get("next"));
  const initialError = searchParams.get("error");

  const [mode, setMode] = useState<LoginMode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    initialError === "auth"
      ? "El enlace de acceso ha caducado o no es válido. Solicita uno nuevo."
      : initialError === "config"
        ? "Falta configurar las variables de Supabase en este entorno."
        : "",
  );
  const [notice, setNotice] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase no está configurado en este entorno.");
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Introduce tu correo electrónico.");
      return;
    }

    setBusy(true);
    try {
      const origin = window.location.origin;

      if (mode === "password") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInError) {
          throw signInError;
        }
        router.push(nextPath);
        router.refresh();
        return;
      }

      if (mode === "magic") {
        const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            shouldCreateUser: false,
            emailRedirectTo: redirectTo,
          },
        });
        if (otpError) {
          throw otpError;
        }
        setNotice(
          "Te hemos enviado un enlace de acceso a tu correo. Ábrelo desde este navegador para entrar.",
        );
        return;
      }

      const resetRedirect = `${origin}/auth/callback?next=${encodeURIComponent("/auth/nueva-clave")}`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        cleanEmail,
        { redirectTo: resetRedirect },
      );
      if (resetError) {
        throw resetError;
      }
      setNotice(
        "Si el correo existe en tu espacio, recibirás un enlace para restablecer la contraseña.",
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo completar el acceso. Revisa tus credenciales.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cc-auth-shell">
      <div className="cc-panel cc-auth-card">
        <div className="cc-auth-brand">
          <span className="cc-brain cc-auth-brain">
            <Brain size={28} strokeWidth={1.5} />
          </span>
          <div>
            <h1 className="text-2xl font-semibold">Cerebral Carlos</h1>
            <p className="cc-muted text-sm">
              Acceso privado a tu espacio de trabajo
            </p>
          </div>
        </div>

        <div className="cc-actions mt-6" role="tablist" aria-label="Método de acceso">
          <Button
            type="button"
            size="sm"
            variant={mode === "password" ? "primary" : "outline"}
            leading={<KeyRound size={14} />}
            onClick={() => {
              setMode("password");
              setError("");
              setNotice("");
            }}
          >
            Contraseña
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "magic" ? "primary" : "outline"}
            leading={<Mail size={14} />}
            onClick={() => {
              setMode("magic");
              setError("");
              setNotice("");
            }}
          >
            Enlace por correo
          </Button>
        </div>

        <ErrorMessage text={error} />
        {notice && <Notice>{notice}</Notice>}

        <form className="cc-form mt-6" onSubmit={(e) => void handleSubmit(e)}>
          <Field label="Correo electrónico">
            <input
              className="cc-input"
              type="email"
              autoComplete="email"
              placeholder="tu@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>

          {mode === "password" && (
            <Field label="Contraseña">
              <input
                className="cc-input"
                type="password"
                autoComplete="current-password"
                placeholder="Tu contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
          )}

          <div className="cc-between">
            <Button
              type="submit"
              variant="primary"
              loading={busy}
            >
              {mode === "password"
                ? "Entrar"
                : mode === "magic"
                  ? "Enviar enlace de acceso"
                  : "Enviar enlace de recuperación"}
            </Button>

            {mode !== "recovery" ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMode("recovery");
                  setError("");
                  setNotice("");
                }}
              >
                ¿Olvidaste tu contraseña?
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMode("password");
                  setError("");
                  setNotice("");
                }}
              >
                Volver a contraseña
              </Button>
            )}
          </div>
        </form>

        <p className="cc-muted text-xs mt-6">
          Acceso restringido por invitación. Las cuentas se gestionan desde
          Supabase Authentication.
        </p>
      </div>
    </div>
  );
}
