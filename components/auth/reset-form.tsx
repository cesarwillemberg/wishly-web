"use client";

import { CircleCheck, LinkIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { AuthHeading } from "@/components/auth/auth-shell";
import { PasswordStrength } from "@/components/auth/password-strength";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordInput } from "@/components/ui/password-input";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { newPasswordError } from "@/lib/password-policy";

type Phase = "checking" | "invalid" | "form" | "done";

/** The link keeps its token in the part after `#`, which browsers never send to a server or a Referer. */
function tokenFromHash(hash: string): string | null {
  const match = /[#&]t=([A-Za-z0-9_-]{20,200})(?:&|$)/.exec(hash);
  return match?.[1] ?? null;
}

/** Opening a second reset link in the same tab only changes the hash, so the form follows it. */
function subscribeToHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export function ResetForm() {
  // null on the server, where the hash does not exist; the real value once the page is in the browser.
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => null,
  );
  const token = hash === null ? null : tokenFromHash(hash);
  // What is known about a link belongs to that link: a new token starts from "unknown" again.
  const [link, setLink] = useState<{ token: string; state: "valid" | "invalid" } | null>(null);
  const [spentFor, setSpentFor] = useState<string | null>(null);
  const linkState = link && link.token === token ? link.state : "unknown";
  const spent = token !== null && spentFor === token;
  const [done, setDone] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch("/api/auth/password/check", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((response) => {
        if (!cancelled) setLink({ token, state: response.ok ? "valid" : "invalid" });
      })
      .catch(() => {
        // The check could not run; the form still works and the real request decides.
        if (!cancelled) setLink({ token, state: "valid" });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  let phase: Phase = "form";
  if (done) phase = "done";
  else if (hash === null) phase = "checking";
  else if (!token || spent || linkState === "invalid") phase = "invalid";
  else if (linkState === "unknown") phase = "checking";
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: { password?: string; confirm?: string } = {};
    const problem = newPasswordError(password);
    if (problem) found.password = problem;
    if (!confirm) found.confirm = "Repita a senha.";
    else if (confirm !== password) found.confirm = "As senhas não são iguais.";
    setErrors(found);
    setFormError(null);
    if (found.password || found.confirm) {
      document.getElementById(found.password ? "reset-password" : "reset-confirm")?.focus();
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/password/reset", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      if (response.status === 404) {
        setSpentFor(token);
        return;
      }
      if (!response.ok) {
        setFormError(body?.message || "Não foi possível alterar a senha agora.");
        return;
      }
      // The link is spent; take it out of the address bar and the history.
      window.history.replaceState(null, "", window.location.pathname);
      setDone(true);
    } catch {
      setFormError("Não foi possível falar com o servidor. Confira a conexão e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (phase === "checking") {
    return (
      <LoadingRegion label="Verificando o link" className="flex w-full flex-col">
        <Skeleton className="h-3 w-28 rounded" />
        <Skeleton className="mt-3 h-9 w-64" />
        <Skeleton className="mt-7 h-12" />
        <Skeleton className="mt-4 h-12" />
      </LoadingRegion>
    );
  }

  if (phase === "invalid") {
    return (
      <div className="page-in flex w-full flex-col">
        <span
          aria-hidden
          className="flex size-14 items-center justify-center rounded-2xl bg-danger/10 text-danger"
        >
          <LinkIcon className="size-7" />
        </span>
        <h1 className="mt-5 font-display text-[32px] leading-[1.15] font-semibold">
          Este link não vale mais
        </h1>
        <p className="mt-2 leading-[1.5] text-muted">
          Ele pode ter expirado (vale por 1 hora) ou já ter sido usado. Peça um novo link para criar
          a sua senha.
        </p>
        <Button asChild className="mt-7 w-full">
          <Link href="/esqueci-senha">Pedir um novo link</Link>
        </Button>
      </div>
    );
  }

  if (phase === "done") {
    return (
      <div className="page-in flex w-full flex-col">
        <span
          aria-hidden
          className="flex size-14 items-center justify-center rounded-2xl bg-forest/12 text-forest"
        >
          <CircleCheck className="size-7" />
        </span>
        <h1 className="mt-5 font-display text-[32px] leading-[1.15] font-semibold">
          Senha alterada
        </h1>
        <p role="status" className="mt-2 leading-[1.5] text-muted">
          Pronto. A sua nova senha já vale, e os outros aparelhos precisam entrar de novo.
        </p>
        <Button asChild className="mt-7 w-full">
          <Link href="/entrar?aviso=senha-alterada">Entrar</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col">
      <AuthHeading eyebrow="Recuperar acesso" title="Crie uma nova senha">
        Escolha uma senha que você ainda não usa em outros lugares.
      </AuthHeading>
      <form onSubmit={onSubmit} noValidate className="mt-7 flex flex-col gap-4">
        <div>
          <Field id="reset-password" label="Nova senha" error={errors.password}>
            {(control) => (
              <PasswordInput
                {...control}
                autoComplete="new-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (errors.password)
                    setErrors((current) => ({ ...current, password: undefined }));
                }}
              />
            )}
          </Field>
          <PasswordStrength id="reset-strength" password={password} email="" name="" />
        </div>
        <Field id="reset-confirm" label="Confirmar nova senha" error={errors.confirm}>
          {(control) => (
            <PasswordInput
              {...control}
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => {
                setConfirm(event.target.value);
                if (errors.confirm) setErrors((current) => ({ ...current, confirm: undefined }));
              }}
            />
          )}
        </Field>
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <Button type="submit" className="w-full" loading={busy}>
          Alterar senha
        </Button>
      </form>
    </div>
  );
}
