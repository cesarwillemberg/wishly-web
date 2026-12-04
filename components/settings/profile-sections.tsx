"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { AddressFields, type AddressErrors, type AddressValues } from "@/components/address-fields";
import { useSessionUser } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { CodeInput } from "@/components/ui/code-input";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Select } from "@/components/ui/select";
import { useCepLookup } from "@/components/use-cep-lookup";
import { emailChangeError } from "@/lib/account";
import {
  confirmEmailChange,
  fetchProfile,
  saveAddress,
  saveProfile,
  startEmailChange,
} from "@/lib/client-api";
import { cepDigits } from "@/lib/cep";
import { cpfDigits, formatCpf, isValidCpf } from "@/lib/cpf";
import { joinList, missingProfile, type Profile } from "@/lib/profile";
import {
  COUNTRIES,
  EMPTY_SIGNUP,
  GENDERS,
  birthDateError,
  fullNameError,
  squash,
  validateAddress,
} from "@/lib/signup";

import { Section, StatusLine, errorText, type Status } from "./section";

export const PROFILE_KEY = ["profile"] as const;

/** The profile, read once and kept in sync as each section saves. */
export function useProfile() {
  return useQuery({ queryKey: PROFILE_KEY, queryFn: fetchProfile, staleTime: 60_000 });
}

function useSaved() {
  const client = useQueryClient();
  const router = useRouter();
  return (profile: Profile) => {
    client.setQueryData(PROFILE_KEY, profile);
    // The header and the notice read the account from the server, so they need a new look.
    router.refresh();
  };
}

/** For an account from before the sign-up asked for CPF and address: says what is missing and where to fill it. */
export function CompleteProfileNotice() {
  const { data } = useProfile();
  if (!data) return null;
  const missing = missingProfile(data);
  if (missing.length === 0) return null;
  return (
    <FormAlert kind="info" className="mt-6">
      <p className="font-semibold">Complete seu cadastro</p>
      <p className="mt-1">
        Faltam {joinList(missing)}. Preencha nas seções{" "}
        <a
          href="#dados-pessoais"
          className="font-semibold text-accent underline underline-offset-4"
        >
          Dados pessoais
        </a>{" "}
        e{" "}
        <a href="#endereco" className="font-semibold text-accent underline underline-offset-4">
          Endereço
        </a>
        . Você continua usando o Wishly normalmente.
      </p>
    </FormAlert>
  );
}

function SectionSkeleton({ title, id }: { title: string; id: string }) {
  return (
    <Section title={title} id={id}>
      <div aria-hidden className="skeleton mt-3 h-24 rounded-lg" />
    </Section>
  );
}

// --- Dados pessoais ---

export function PersonalDataSection({ children }: { children?: ReactNode }) {
  const { data } = useProfile();
  if (!data) return <SectionSkeleton title="Dados pessoais" id="dados-pessoais" />;
  return (
    <Section title="Dados pessoais" id="dados-pessoais">
      {children}
      <PersonalForm profile={data} />
      <CpfForm profile={data} />
    </Section>
  );
}

function PersonalForm({ profile }: { profile: Profile }) {
  const saved = useSaved();
  const [fullName, setFullName] = useState(profile.fullName ?? "");
  const [birthDate, setBirthDate] = useState(profile.birthDate ?? "");
  const [gender, setGender] = useState(profile.gender ?? "");
  const [errors, setErrors] = useState<{ fullName?: string; birthDate?: string; gender?: string }>(
    {},
  );
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = {
      fullName: fullNameError(fullName) ?? undefined,
      birthDate: birthDateError(birthDate, new Date()) ?? undefined,
      gender: gender ? undefined : "Escolha uma opção de gênero.",
    };
    setErrors(found);
    setStatus(null);
    if (found.fullName || found.birthDate || found.gender) return;
    setBusy(true);
    try {
      saved(await saveProfile({ full_name: squash(fullName), birth_date: birthDate, gender }));
      setStatus({ kind: "ok", text: "Dados pessoais atualizados." });
    } catch (reason) {
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível salvar os dados.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="mt-4 flex flex-col gap-4">
      <Field id="settings-fullName" label="Nome completo" error={errors.fullName}>
        {(control) => (
          <Input
            {...control}
            autoComplete="name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />
        )}
      </Field>
      <Field id="settings-birthDate" label="Data de nascimento" error={errors.birthDate}>
        {(control) => (
          <Input
            {...control}
            type="date"
            min="1900-01-01"
            autoComplete="bday"
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
          />
        )}
      </Field>
      <Field id="settings-gender" label="Gênero" error={errors.gender}>
        {(control) => (
          <Select {...control} value={gender} onChange={(event) => setGender(event.target.value)}>
            <option value="">Escolha uma opção</option>
            {GENDERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div>
        <Button type="submit" size="sm" loading={busy}>
          {busy ? "Salvando…" : "Salvar dados"}
        </Button>
        <StatusLine status={status} />
      </div>
    </form>
  );
}

function CpfForm({ profile }: { profile: Profile }) {
  const saved = useSaved();
  const [cpf, setCpf] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ cpf?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const country = profile.address?.country ?? "BR";
  if (country !== "BR") return null;

  if (profile.cpfMasked) {
    return (
      <div className="mt-6 flex flex-col gap-1 border-t border-line pt-6">
        <p className="text-sm font-semibold text-ink">CPF</p>
        <p className="mt-1 text-muted">{profile.cpfMasked}</p>
        <p className="text-sm text-muted">O CPF não pode ser alterado depois de cadastrado.</p>
      </div>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = {
      cpf: isValidCpf(cpf) ? undefined : "Informe um CPF válido.",
      password: password ? undefined : "Informe a senha atual.",
    };
    setErrors(found);
    setStatus(null);
    if (found.cpf || found.password) return;
    setBusy(true);
    try {
      saved(await saveProfile({ cpf: cpfDigits(cpf), password }));
      setCpf("");
      setPassword("");
      setStatus({ kind: "ok", text: "CPF atualizado." });
    } catch (reason) {
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível salvar o CPF.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      className="mt-6 flex flex-col gap-4 border-t border-line pt-6"
    >
      <div>
        <p className="text-sm font-semibold text-ink">CPF</p>
        <p className="mt-1 text-muted">Ainda não informado</p>
      </div>
      <Field
        id="settings-cpf"
        label="CPF"
        error={errors.cpf}
        hint="Depois de salvo, o CPF não poderá ser alterado. Por segurança, o número completo nunca aparece de novo."
      >
        {(control) => (
          <Input
            {...control}
            inputMode="numeric"
            autoComplete="off"
            placeholder="000.000.000-00"
            value={cpf}
            onChange={(event) => setCpf(formatCpf(event.target.value))}
          />
        )}
      </Field>
      <Field id="settings-cpf-password" label="Senha atual" error={errors.password}>
        {(control) => (
          <PasswordInput
            {...control}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        )}
      </Field>
      <div>
        <Button type="submit" size="sm" loading={busy}>
          {busy ? "Salvando…" : "Salvar CPF"}
        </Button>
        <StatusLine status={status} />
      </div>
    </form>
  );
}

// --- Contato (e-mail) ---

type Pending = { email: string; masked: string; password: string };

export function ContactSection() {
  const user = useSessionUser();
  const router = useRouter();
  const saved = useSaved();
  const { data } = useProfile();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const counting = wait > 0;
  useEffect(() => {
    if (!counting) return;
    const timer = window.setInterval(() => setWait((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [counting]);

  async function start(event?: FormEvent) {
    event?.preventDefault();
    const target = pending?.email ?? email;
    const secret = pending?.password ?? password;
    const invalid = emailChangeError(user.email, target, secret);
    if (invalid) {
      setStatus({ kind: "error", text: invalid });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const started = await startEmailChange(target, secret);
      setPending({ email: started.pendingEmail, masked: started.maskedEmail, password: secret });
      setPassword("");
      setCode("");
      setWait(started.resendAfter);
      setStatus({
        kind: started.emailSent ? "ok" : "error",
        text: started.emailSent
          ? `Enviamos um código para ${started.maskedEmail}. O e-mail só muda depois de confirmar.`
          : "Não conseguimos enviar o e-mail agora. Tente reenviar em instantes.",
      });
    } catch (reason) {
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível trocar o e-mail.") });
    } finally {
      setBusy(false);
    }
  }

  async function confirm(value: string) {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setStatus(null);
    try {
      await confirmEmailChange(value);
      setPending(null);
      setEmail("");
      setCode("");
      setStatus({ kind: "ok", text: "E-mail atualizado." });
      if (data) saved({ ...data, email: pending?.email ?? data.email, pendingEmail: null });
      else router.refresh();
    } catch (reason) {
      setCode("");
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível confirmar o código.") });
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    setPending(null);
    setCode("");
    setStatus(null);
  }

  return (
    <Section title="Informações de contato" id="contato">
      <p className="mt-3 text-sm font-semibold text-ink">E-mail</p>
      <p className="mt-1 text-muted">{user.email}</p>
      {user.pendingEmail && !pending ? (
        <p className="mt-1 text-sm text-muted">
          Aguardando a confirmação de {user.pendingEmail}. Peça um novo código abaixo se precisar.
        </p>
      ) : null}
      {pending ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void confirm(code);
          }}
          noValidate
          className="mt-4 flex flex-col gap-4"
        >
          <div>
            <label
              htmlFor="settings-email-code"
              className="mb-2 block text-sm font-semibold text-ink"
            >
              Código enviado para {pending.masked}
            </label>
            <CodeInput
              id="settings-email-code"
              value={code}
              onChange={setCode}
              onComplete={(value) => void confirm(value)}
              disabled={busy}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" loading={busy} disabled={code.length !== 6}>
              Confirmar e-mail
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => void start()}
              disabled={busy || wait > 0}
            >
              {wait > 0 ? `Reenviar em ${wait} s` : "Reenviar código"}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={cancel} disabled={busy}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={(event) => void start(event)}
          noValidate
          className="mt-4 flex flex-col gap-4"
        >
          <Field id="settings-email" label="Novo e-mail">
            {(control) => (
              <Input
                {...control}
                type="email"
                value={email}
                autoComplete="email"
                onChange={(event) => setEmail(event.target.value)}
              />
            )}
          </Field>
          <Field id="settings-email-password" label="Senha atual">
            {(control) => (
              <PasswordInput
                {...control}
                value={password}
                autoComplete="current-password"
                onChange={(event) => setPassword(event.target.value)}
              />
            )}
          </Field>
          <div>
            <Button type="submit" size="sm" loading={busy}>
              {busy ? "Enviando…" : "Trocar e-mail"}
            </Button>
          </div>
        </form>
      )}
      <StatusLine status={status} />
    </Section>
  );
}

// --- Endereço ---

function addressValues(profile: Profile): AddressValues {
  const address = profile.address;
  return {
    country: address?.country ?? "BR",
    postalCode: address?.postalCode ?? "",
    state: address?.state ?? "",
    city: address?.city ?? "",
    district: address?.district ?? "",
    street: address?.street ?? "",
    number: address?.number ?? "",
    complement: address?.complement ?? "",
  };
}

export function AddressSection() {
  const { data } = useProfile();
  if (!data) return <SectionSkeleton title="Endereço" id="endereco" />;
  return (
    <Section title="Endereço" id="endereco">
      <AddressForm profile={data} />
    </Section>
  );
}

function AddressForm({ profile }: { profile: Profile }) {
  const saved = useSaved();
  const [values, setValues] = useState<AddressValues>(() => addressValues(profile));
  const [errors, setErrors] = useState<AddressErrors>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const brazil = values.country === "BR";

  const cep = useCepLookup({
    // The stored CEP is not looked up again just because the page opened.
    enabled:
      brazil && cepDigits(values.postalCode) !== cepDigits(profile.address?.postalCode ?? ""),
    postalCode: values.postalCode,
    onFound: (found) => {
      setValues((current) => ({
        ...current,
        state: found.state || current.state,
        city: found.city || current.city,
        district: found.district || current.district,
        street: found.street || current.street,
      }));
      setErrors({});
    },
  });

  function change<K extends keyof AddressValues>(key: K, value: AddressValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateAddress({ ...EMPTY_SIGNUP, ...values });
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) {
      const first = Object.keys(found)[0];
      document.getElementById(`settings-address-${first}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      saved(
        await saveAddress({
          country: values.country,
          postal_code: brazil ? cepDigits(values.postalCode) : squash(values.postalCode),
          state: brazil ? values.state : squash(values.state),
          city: squash(values.city),
          district: squash(values.district) || null,
          street: squash(values.street),
          number: squash(values.number),
          complement: squash(values.complement) || null,
        }),
      );
      setStatus({ kind: "ok", text: "Endereço atualizado." });
    } catch (reason) {
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível salvar o endereço.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="mt-4 flex flex-col gap-4">
      <Field id="settings-address-country" label="País">
        {(control) => (
          <Select
            {...control}
            autoComplete="country"
            value={values.country}
            onChange={(event) => {
              // The state is a list for Brazil and free text elsewhere, so it starts over.
              setValues({ ...values, country: event.target.value, postalCode: "", state: "" });
              setErrors({});
            }}
          >
            {COUNTRIES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </Field>{" "}
      <AddressFields
        idPrefix="settings-address"
        values={values}
        errors={errors}
        cep={cep}
        onChange={change}
      />
      <div>
        <Button type="submit" size="sm" loading={busy}>
          {busy ? "Salvando…" : "Salvar endereço"}
        </Button>
        <StatusLine status={status} />
      </div>
    </form>
  );
}
