"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { AuthHeading } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { cleanEmail, passwordError } from "@/lib/api/parse";
import { safeNextPath } from "@/lib/navigation";

type Errors = { email?: string; password?: string };

const NOTICES: Record<string, string> = {
  "senha-alterada": "Senha alterada. Entre com a nova senha.",
  "email-confirmado": "E-mail confirmado. Já pode entrar.",
};

/** The next page, kept through sign-in, sign-up and confirmation so an invite code is not lost. */
function withNext(path: string, next: string | null): string {
  return next && next !== "/" ? `${path}?next=${encodeURIComponent(next)}` : path;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const notice = NOTICES[params.get("aviso") ?? ""];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextEmail = cleanEmail(email);
    const found: Errors = {};
    if (!nextEmail) found.email = "Informe um e-mail válido.";
    if (!password) found.password = "Informe a senha.";
    else {
      const invalid = passwordError(password);
      if (invalid) found.password = invalid;
    }
    setErrors(found);
    setFormError(null);
    if (found.email || found.password) {
      document.getElementById(found.email ? "login-email" : "login-password")?.focus();
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ email: nextEmail, password, remember }),
      });
      const body = (await response.json().catch(() => null)) as {
        message?: string;
        code?: string;
      } | null;
      if (response.status === 403 && body?.code === "email_not_verified") {
        router.replace(withNext("/confirmar-email", next));
        return;
      }
      if (!response.ok) {
        setFormError(body?.message || "Não foi possível concluir agora.");
        return;
      }
      setDone(true);
      router.replace(next);
      router.refresh();
    } catch {
      setFormError("Não foi possível falar com o servidor. Confira a conexão e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col">
      <AuthHeading eyebrow="Entrar" title="Bem-vindo de volta">
        Entre para ver as suas listas de desejos.
      </AuthHeading>
      <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-4" noValidate>
        {notice ? <FormAlert kind="success">{notice}</FormAlert> : null}
        <Field id="login-email" label="E-mail" error={errors.email}>
          {(control) => (
            <Input
              {...control}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (errors.email) setErrors((current) => ({ ...current, email: undefined }));
              }}
              required
            />
          )}
        </Field>
        <Field id="login-password" label="Senha" error={errors.password}>
          {(control) => (
            <PasswordInput
              {...control}
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (errors.password) setErrors((current) => ({ ...current, password: undefined }));
              }}
              required
            />
          )}
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Checkbox
            id="login-remember"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          >
            Manter conectado
          </Checkbox>
          <Link
            href={withNext("/esqueci-senha", next)}
            className="rounded text-[15px] font-semibold text-accent underline-offset-4 hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
          >
            Esqueci minha senha
          </Link>
        </div>
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {done ? <FormAlert kind="success">Login realizado com sucesso.</FormAlert> : null}
        <Button type="submit" className="w-full" loading={busy || done}>
          Entrar
        </Button>
      </form>
      <p className="mt-6 text-center text-[15px] text-muted">
        Ainda não tem conta?{" "}
        <Link
          href={withNext("/cadastro", next)}
          className="rounded font-semibold text-accent underline-offset-4 hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
        >
          Criar uma conta
        </Link>
      </p>
    </div>
  );
}
