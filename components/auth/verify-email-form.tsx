"use client";

import { CircleCheck, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { AuthHeading } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CodeInput } from "@/components/ui/code-input";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { cleanEmail } from "@/lib/api/parse";
import { safeNextPath } from "@/lib/navigation";

type Answer = {
  message?: string;
  code?: string;
  maskedEmail?: string;
  resendAfter?: number;
  emailSent?: boolean;
};

async function post(path: string, body: Record<string, unknown>): Promise<[number, Answer | null]> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  return [response.status, (await response.json().catch(() => null)) as Answer | null];
}

export function VerifyEmailForm({
  maskedEmail,
  resendAfter,
  hasCode,
}: {
  maskedEmail: string;
  resendAfter: number;
  /** False when the last code has expired: the person is told to ask for another. */
  hasCode: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [masked, setMasked] = useState(maskedEmail);
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(
    hasCode ? null : "O código anterior expirou. Toque em “Reenviar código” para receber outro.",
  );
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [wait, setWait] = useState(resendAfter);
  const [changing, setChanging] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newEmailError, setNewEmailError] = useState<string | null>(null);

  const counting = wait > 0;
  useEffect(() => {
    if (!counting) return;
    const timer = window.setInterval(() => setWait((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [counting]);

  function expired() {
    router.replace("/entrar");
  }

  async function confirm(value: string) {
    if (busy || done || value.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const [status, body] = await post("/api/auth/verify", { code: value, remember });
      if (status === 401 || body?.code === "pending_expired") {
        expired();
        return;
      }
      if (status < 200 || status >= 300) {
        setError(body?.message || "Não foi possível confirmar agora.");
        setCode("");
        document.getElementById("verify-code")?.focus();
        return;
      }
      setDone(true);
      router.replace(next);
      router.refresh();
    } catch {
      setError("Não foi possível falar com o servidor. Confira a conexão e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (sending || wait > 0) return;
    setSending(true);
    setError(null);
    setInfo(null);
    try {
      const [status, body] = await post("/api/auth/verify/resend", {});
      if (status === 401) return expired();
      if (status < 200 || status >= 300) {
        setError(body?.message || "Não foi possível enviar outro código agora.");
        return;
      }
      setCode("");
      setWait(body?.resendAfter ?? 60);
      setInfo(
        body?.emailSent === false
          ? "Não conseguimos enviar o e-mail agora. Tente de novo em instantes."
          : "Enviamos um novo código. O anterior deixou de valer.",
      );
    } catch {
      setError("Não foi possível falar com o servidor. Confira a conexão e tente de novo.");
    } finally {
      setSending(false);
    }
  }

  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = cleanEmail(newEmail);
    if (!email) {
      setNewEmailError("Informe um e-mail válido.");
      return;
    }
    setNewEmailError(null);
    setSending(true);
    try {
      const [status, body] = await post("/api/auth/verify/email", { email });
      if (status === 401) return expired();
      if (status < 200 || status >= 300) {
        setNewEmailError(body?.message || "Não foi possível trocar o e-mail agora.");
        return;
      }
      setMasked(body?.maskedEmail ?? email);
      setWait(body?.resendAfter ?? 60);
      setChanging(false);
      setNewEmail("");
      setCode("");
      setError(null);
      setInfo(
        body?.emailSent === false
          ? "E-mail trocado, mas não conseguimos enviar o código agora. Toque em “Reenviar código”."
          : "E-mail corrigido. Enviamos um novo código para ele.",
      );
    } catch {
      setNewEmailError("Não foi possível falar com o servidor. Tente de novo.");
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <div className="page-in flex flex-col items-center text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-forest/12 text-forest">
          <CircleCheck aria-hidden className="size-9" />
        </span>
        <h1 className="mt-5 font-display text-[32px] leading-[1.15] font-semibold">
          E-mail confirmado
        </h1>
        <p role="status" className="mt-2 text-muted">
          Tudo certo. Entrando na sua conta.
        </p>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col">
      <span
        aria-hidden
        className="flex size-14 items-center justify-center rounded-2xl bg-chip text-accent"
      >
        <Mail className="size-7" />
      </span>
      <div className="mt-5">
        <AuthHeading eyebrow="Confirmação" title="Confirme o seu e-mail">
          Enviamos um código de 6 números para <strong className="text-ink">{masked}</strong>. Ele
          vale por 15 minutos.
        </AuthHeading>
      </div>

      <form
        className="mt-7 flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void confirm(code);
        }}
        noValidate
      >
        <div>
          <label htmlFor="verify-code" className="mb-2 block text-sm font-semibold text-ink">
            Código de confirmação
          </label>
          <CodeInput
            id="verify-code"
            value={code}
            onChange={(value) => {
              setCode(value);
              if (error) setError(null);
            }}
            onComplete={(value) => void confirm(value)}
            invalid={Boolean(error)}
            disabled={busy}
            describedBy={error ? "verify-error" : undefined}
          />
        </div>
        {error ? (
          <div id="verify-error">
            <FormAlert>{error}</FormAlert>
          </div>
        ) : null}
        {info && !error ? <FormAlert kind="info">{info}</FormAlert> : null}
        <Checkbox
          id="verify-remember"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
        >
          Manter conectado
        </Checkbox>
        <Button type="submit" className="w-full" loading={busy} disabled={code.length !== 6}>
          Confirmar e-mail
        </Button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-3 text-[15px]">
        <p className="text-muted">Não chegou? Veja a caixa de spam ou peça outro código.</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void resend()}
          loading={sending && !changing}
          disabled={wait > 0}
        >
          {wait > 0 ? `Reenviar código em ${wait} s` : "Reenviar código"}
        </Button>
        {changing ? (
          <form onSubmit={(event) => void changeEmail(event)} noValidate className="w-full">
            <Field id="verify-new-email" label="E-mail correto" error={newEmailError}>
              {(control) => (
                <Input
                  {...control}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={newEmail}
                  onChange={(event) => setNewEmail(event.target.value)}
                  autoFocus
                />
              )}
            </Field>
            <div className="mt-3 flex gap-3">
              <Button type="button" variant="outline" onClick={() => setChanging(false)}>
                Cancelar
              </Button>
              <Button type="submit" className="flex-1" loading={sending}>
                Enviar código
              </Button>
            </div>
          </form>
        ) : (
          <Button type="button" variant="ghost" size="sm" onClick={() => setChanging(true)}>
            Usar outro e-mail
          </Button>
        )}
        <Link
          href="/entrar"
          className="rounded text-muted underline-offset-4 hover:text-ink hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
        >
          Voltar para entrar
        </Link>
      </div>
    </div>
  );
}
