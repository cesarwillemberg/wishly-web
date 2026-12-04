"use client";

import { useMutation } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { PublicApiError } from "@/lib/public-client-api";
import { removeEmail, saveEmail, type SantaAccess } from "@/lib/santa-public-client";
import type { SantaMe } from "@/lib/secret-santa";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Optional: the personal link and the draw notice by e-mail. The box starts unticked. */
export function ParticipantEmail({
  slug,
  access,
  me,
  onChange,
}: {
  slug: string;
  access: SantaAccess;
  me: SantaMe;
  onChange: (next: SantaMe) => void;
}) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; consent?: string }>({});
  const [sent, setSent] = useState(false);
  const save = useMutation({
    mutationFn: () => saveEmail(slug, access, email.trim()),
    onSuccess: (next) => {
      setSent(true);
      setEmail("");
      setConsent(false);
      onChange(next);
    },
  });
  const stop = useMutation({
    mutationFn: () => removeEmail(slug, access),
    onSuccess: (next) => {
      setSent(false);
      onChange(next);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!EMAIL.test(email.trim())) found.email = "Informe um e-mail válido.";
    if (!consent) found.consent = "Marque a opção para receber por e-mail.";
    setErrors(found);
    if (Object.keys(found).length === 0) save.mutate();
  }

  const failure = save.error ?? stop.error;
  return (
    <section aria-labelledby="santa-email" className="mt-5 rounded-2xl bg-cream/60 p-5">
      <h2 id="santa-email" className="flex items-center gap-2 font-semibold">
        <Mail aria-hidden className="size-5" />
        Receber meu link por e-mail
      </h2>
      {failure ? (
        <FormAlert className="mt-3">
          {failure instanceof PublicApiError ? failure.message : "Não foi possível concluir agora."}
        </FormAlert>
      ) : null}
      {me.me.hasEmail ? (
        <div className="mt-2">
          <p className="text-sm" role="status">
            {sent
              ? "Enviamos o seu link para o seu e-mail. Você também recebe o aviso quando o sorteio sair."
              : "Você recebe por e-mail o aviso quando o sorteio sair."}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2"
            loading={stop.isPending}
            onClick={() => stop.mutate()}
          >
            Parar de receber
          </Button>
        </div>
      ) : (
        <form className="mt-3 flex flex-col gap-3" onSubmit={submit} noValidate>
          <p className="text-sm text-muted">
            Para abrir o grupo em outro aparelho e saber quando o sorteio sair. Opcional.
          </p>
          <Field id="santa-email-input" label="E-mail" error={errors.email}>
            {(control) => (
              <Input
                {...control}
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            )}
          </Field>
          <Checkbox
            id="santa-email-consent"
            checked={consent}
            error={errors.consent}
            onChange={(event) => setConsent(event.target.checked)}
          >
            Quero receber meu link e o aviso do sorteio por e-mail
          </Checkbox>
          <Button type="submit" variant="outline" loading={save.isPending}>
            Enviar
          </Button>
        </form>
      )}
    </section>
  );
}
