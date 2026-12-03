"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { AuthHeading } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { cleanEmail } from "@/lib/api/parse";
import { safeNextPath } from "@/lib/navigation";

export function ForgotForm() {
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const back = next !== "/" ? `/entrar?next=${encodeURIComponent(next)}` : "/entrar";
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = cleanEmail(email);
    if (!clean) {
      setFieldError("Informe um e-mail válido.");
      document.getElementById("forgot-email")?.focus();
      return;
    }
    setFieldError(null);
    setFormError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/auth/password/forgot", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ email: clean }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { message?: string } | null;
        setFormError(body?.message || "Não foi possível enviar agora. Tente de novo.");
        return;
      }
      setSentTo(clean);
    } catch {
      setFormError("Não foi possível falar com o servidor. Confira a conexão e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div className="page-in flex w-full flex-col">
        <span
          aria-hidden
          className="flex size-14 items-center justify-center rounded-2xl bg-chip text-accent"
        >
          <MailCheck className="size-7" />
        </span>
        <h1 className="mt-5 font-display text-[32px] leading-[1.15] font-semibold">
          Confira o seu e-mail
        </h1>
        <p role="status" className="mt-2 leading-[1.5] text-muted">
          Se existir uma conta com <strong className="text-ink">{sentTo}</strong>, enviamos um link
          para criar uma nova senha. Ele vale por 1 hora e só pode ser usado uma vez.
        </p>
        <p className="mt-4 text-[15px] leading-[1.5] text-muted">
          Não chegou? Veja a caixa de spam ou tente de novo em alguns minutos.
        </p>
        <Button asChild className="mt-7 w-full">
          <Link href={back}>Voltar para entrar</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col">
      <AuthHeading eyebrow="Recuperar acesso" title="Esqueceu a senha?">
        Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
      </AuthHeading>
      <form onSubmit={onSubmit} noValidate className="mt-7 flex flex-col gap-4">
        <Field id="forgot-email" label="E-mail" error={fieldError}>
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
                if (fieldError) setFieldError(null);
              }}
              required
            />
          )}
        </Field>
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <Button type="submit" className="w-full" loading={busy}>
          Enviar link
        </Button>
      </form>
      <p className="mt-6 text-center text-[15px]">
        <Link
          href={back}
          className="rounded font-semibold text-accent underline-offset-4 hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
        >
          Voltar para entrar
        </Link>
      </p>
    </div>
  );
}
