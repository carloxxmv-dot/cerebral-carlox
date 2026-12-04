"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/bc";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ErrorMessage, Field, Notice } from "@/components/workspace/ui";

export default function NewPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");

    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase no está configurado en este entorno.");
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) {
        throw updateError;
      }
      setNotice("Contraseña actualizada. Entrando al espacio...");
      router.push("/");
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar la contraseña.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cc-auth-shell">
      <div className="cc-panel cc-auth-card">
        <div className="cc-row">
          <KeyRound size={22} />
          <h1 className="text-xl font-semibold">Definir nueva contraseña</h1>
        </div>
        <p className="cc-muted text-sm mt-2">
          Elige una contraseña segura para acceder a Cerebral Carlos.
        </p>

        <ErrorMessage text={error} />
        {notice && <Notice>{notice}</Notice>}

        <form className="cc-form mt-6" onSubmit={(e) => void handleSubmit(e)}>
          <Field label="Nueva contraseña">
            <input
              className="cc-input"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          <Field label="Repetir contraseña">
            <input
              className="cc-input"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </Field>
          <div className="cc-actions">
            <Button type="submit" variant="primary" loading={busy}>
              Guardar contraseña
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => router.push("/")}
            >
              Volver al espacio
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
