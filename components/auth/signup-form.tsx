"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { AddressFields } from "@/components/address-fields";
import { AuthHeading } from "@/components/auth/auth-shell";
import { PasswordStrength } from "@/components/auth/password-strength";
import { play } from "@/components/motion/gsap";
import { useCepLookup } from "@/components/use-cep-lookup";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Select } from "@/components/ui/select";
import { Stepper } from "@/components/ui/stepper";
import { formatCpf } from "@/lib/cpf";
import { DURATION, EASE } from "@/lib/motion";
import { safeNextPath } from "@/lib/navigation";
import {
  COUNTRIES,
  EMPTY_SIGNUP,
  GENDERS,
  SIGNUP_STEPS,
  STEP_VALIDATORS,
  isBrazil,
  signupBody,
  stepOfField,
  type SignupErrors,
  type SignupForm,
} from "@/lib/signup";
import { cn } from "@/lib/utils";

/** Server messages that belong to one field, so the person is sent back to fix exactly that. */
const SERVER_FIELDS: [RegExp, keyof SignupForm][] = [
  [/e-mail/i, "email"],
  [/CPF/, "cpf"],
  [/nome/i, "fullName"],
  [/nascimento|anos/i, "birthDate"],
  [/gênero/i, "gender"],
  [/CEP|código postal/i, "postalCode"],
  [/estado|região/i, "state"],
  [/cidade/i, "city"],
  [/bairro/i, "district"],
  [/rua/i, "street"],
  [/número/i, "number"],
  [/senha/i, "password"],
  [/Termos|Privacidade/, "acceptTerms"],
];

function withNext(path: string, next: string): string {
  return next !== "/" ? `${path}?next=${encodeURIComponent(next)}` : path;
}

const LINK =
  "rounded font-semibold text-accent underline-offset-4 hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none";

export function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [form, setForm] = useState<SignupForm>(EMPTY_SIGNUP);
  const [errors, setErrors] = useState<SignupErrors>({});
  const [step, setStep] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const stepTitle = useRef<HTMLHeadingElement>(null);
  const direction = useRef(1);
  const firstRender = useRef(true);
  // A field to focus once the step it lives on is shown (a server error sends the person back to it).
  const focusAfterStep = useRef<keyof SignupForm | null>(null);
  const brazil = isBrazil(form);

  function set<K extends keyof SignupForm>(key: K, value: SignupForm[K]) {
    // A browser can repeat a change when a field comes back (autofill, restoring a step). That says nothing
    // new, so it must not erase the message the server just gave for that field.
    if (form[key] === value) return;
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  // True while a mouse button or finger is down. A message that appears when a field loses focus moves
  // everything below it, so a click that started on the next control would end on another one and be lost.
  const pointerDown = useRef(false);
  useEffect(() => {
    const down = () => {
      pointerDown.current = true;
    };
    const up = () => {
      pointerDown.current = false;
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, []);

  /**
   * Feedback when a field is left, only for something already typed, so an untouched field stays calm.
   * It only adds a message: typing clears one (see set), and a blur must never erase what the server
   * said about a field that looks fine here ("Este e-mail já tem uma conta.").
   */
  function check(field: keyof SignupForm) {
    const run = () => {
      const value = form[field];
      if (value === "" || value === false) return;
      const problem = STEP_VALIDATORS[stepOfField(field)]!(form)[field];
      if (problem) setErrors((current) => ({ ...current, [field]: problem }));
    };
    if (!pointerDown.current) return run();
    // After the click that caused the blur has finished.
    window.addEventListener("pointerup", () => window.setTimeout(run, 0), {
      once: true,
      capture: true,
    });
  }

  // A step change glides in, and moves focus to the step's title for keyboards and screen readers.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const element = panel.current;
    if (element) {
      play(
        element,
        { opacity: 0, x: 16 * direction.current },
        {
          opacity: 1,
          x: 0,
          duration: DURATION.base,
          ease: EASE.enter,
          clearProps: "opacity,transform",
        },
        element,
      );
    }
    const field = focusAfterStep.current;
    focusAfterStep.current = null;
    const target = field ? document.getElementById(`signup-${field}`) : null;
    if (target) {
      target.focus();
      return;
    }
    stepTitle.current?.focus({ preventScroll: true });
    stepTitle.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [step]);

  // The address comes from the CEP; the person can still correct every field.
  const cep = useCepLookup({
    enabled: brazil,
    postalCode: form.postalCode,
    onFound: (found) => {
      setForm((current) => ({
        ...current,
        state: found.state || current.state,
        city: found.city || current.city,
        district: found.district || current.district,
        street: found.street || current.street,
      }));
      setErrors((current) => ({
        ...current,
        postalCode: undefined,
        state: undefined,
        city: undefined,
        district: undefined,
        street: undefined,
      }));
      document.getElementById(found.street ? "signup-number" : "signup-street")?.focus();
    },
  });

  function goTo(target: number) {
    direction.current = target > step ? 1 : -1;
    setFormError(null);
    setStep(target);
  }

  function focusFirst(found: SignupErrors) {
    const first = (Object.keys(found) as (keyof SignupForm)[])[0];
    if (first) document.getElementById(`signup-${first}`)?.focus();
  }

  function advance() {
    const found = STEP_VALIDATORS[step]!(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirst(found);
      return;
    }
    goTo(step + 1);
  }

  async function submit() {
    // Every step again, in case something changed behind the person's back (autofill, back button).
    for (let index = 0; index < STEP_VALIDATORS.length; index += 1) {
      const found = STEP_VALIDATORS[index]!(form);
      if (Object.keys(found).length > 0) {
        setErrors(found);
        if (index !== step) goTo(index);
        else focusFirst(found);
        return;
      }
    }
    setBusy(true);
    setFormError(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(signupBody(form)),
      });
      const body = (await response.json().catch(() => null)) as {
        message?: string;
        next?: string;
      } | null;
      if (!response.ok) {
        reportServerError(body?.message || "Não foi possível criar a conta agora.");
        return;
      }
      router.replace(withNext(body?.next || "/confirmar-email", next));
    } catch {
      setFormError("Não foi possível falar com o servidor. Confira a conexão e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  function reportServerError(message: string) {
    const match = SERVER_FIELDS.find(([pattern]) => pattern.test(message));
    if (!match) {
      setFormError(message);
      return;
    }
    const field = match[1];
    setErrors({ [field]: message });
    const target = stepOfField(field);
    if (target !== step) {
      focusAfterStep.current = field;
      goTo(target);
    } else {
      setFormError(message);
      document.getElementById(`signup-${field}`)?.focus();
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (step < SIGNUP_STEPS.length - 1) advance();
    else void submit();
  }

  return (
    <div className="flex w-full flex-col">
      <AuthHeading eyebrow="Criar conta" title="Crie a sua conta">
        Leva um minuto. Os seus dados ficam protegidos e só você os vê.
      </AuthHeading>
      <div className="mt-6">
        <Stepper steps={SIGNUP_STEPS} current={step} />
      </div>
      <form onSubmit={onSubmit} noValidate className="mt-7">
        <div ref={panel} className="flex flex-col gap-4">
          <h2
            ref={stepTitle}
            tabIndex={-1}
            className="font-display text-[22px] font-semibold outline-none"
          >
            {SIGNUP_STEPS[step]?.label}
          </h2>

          {step === 0 ? (
            <>
              <Field id="signup-country" label="País" error={errors.country}>
                {(control) => (
                  <Select
                    {...control}
                    value={form.country}
                    autoComplete="country"
                    onChange={(event) => {
                      const country = event.target.value;
                      // The state is a list for Brazil and free text elsewhere, so it starts over.
                      setForm((current) => ({
                        ...current,
                        country,
                        state: "",
                        postalCode: "",
                        cpf: "",
                      }));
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
              </Field>
              <Field id="signup-fullName" label="Nome completo" error={errors.fullName}>
                {(control) => (
                  <Input
                    {...control}
                    autoComplete="name"
                    placeholder="Como no seu documento"
                    value={form.fullName}
                    onChange={(event) => set("fullName", event.target.value)}
                    onBlur={() => check("fullName")}
                  />
                )}
              </Field>
              <Field
                id="signup-email"
                label="E-mail"
                error={errors.email}
                hint="Enviaremos um código para confirmar."
              >
                {(control) => (
                  <Input
                    {...control}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="voce@exemplo.com"
                    value={form.email}
                    onChange={(event) => set("email", event.target.value)}
                    onBlur={() => check("email")}
                  />
                )}
              </Field>
              <Field id="signup-birthDate" label="Data de nascimento" error={errors.birthDate}>
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    min="1900-01-01"
                    autoComplete="bday"
                    value={form.birthDate}
                    onChange={(event) => set("birthDate", event.target.value)}
                    onBlur={() => check("birthDate")}
                  />
                )}
              </Field>
              <fieldset aria-describedby={errors.gender ? "signup-gender-error" : undefined}>
                <legend className="mb-1.5 text-sm font-semibold text-ink">Gênero</legend>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Gênero">
                  {GENDERS.map((option, index) => (
                    <label key={option.value} className="cursor-pointer">
                      <input
                        id={index === 0 ? "signup-gender" : undefined}
                        type="radio"
                        name="gender"
                        value={option.value}
                        checked={form.gender === option.value}
                        onChange={() => set("gender", option.value)}
                        className="peer sr-only"
                      />
                      <span
                        className={cn(
                          "flex h-12 items-center justify-center rounded-lg border border-control bg-surface px-2 text-[15px] text-ink transition-colors hover:bg-paper peer-checked:border-accent peer-checked:bg-chip peer-checked:font-semibold peer-focus-visible:ring-[1.4px] peer-focus-visible:ring-accent",
                          errors.gender && "border-danger",
                        )}
                      >
                        {option.label}
                      </span>
                    </label>
                  ))}
                </div>
                {errors.gender ? (
                  <p
                    id="signup-gender-error"
                    aria-live="polite"
                    className="mt-1.5 text-sm text-danger"
                  >
                    {errors.gender}
                  </p>
                ) : null}
              </fieldset>
              {brazil ? (
                <Field
                  id="signup-cpf"
                  label="CPF"
                  error={errors.cpf}
                  hint="Usado só para identificar a sua conta."
                >
                  {(control) => (
                    <Input
                      {...control}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="000.000.000-00"
                      value={form.cpf}
                      onChange={(event) => set("cpf", formatCpf(event.target.value))}
                      onBlur={() => check("cpf")}
                    />
                  )}
                </Field>
              ) : null}
            </>
          ) : null}

          {step === 1 ? (
            <AddressFields
              idPrefix="signup"
              values={form}
              errors={errors}
              cep={cep}
              onChange={set}
              onBlur={check}
            />
          ) : null}

          {step === 2 ? (
            <>
              <Field id="signup-password" label="Senha" error={errors.password}>
                {(control) => (
                  <PasswordInput
                    {...control}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(event) => set("password", event.target.value)}
                    onBlur={() => check("password")}
                  />
                )}
              </Field>
              <PasswordStrength
                id="signup-strength"
                password={form.password}
                email={form.email}
                name={form.fullName}
              />
              <Field id="signup-confirm" label="Confirmar senha" error={errors.confirm}>
                {(control) => (
                  <PasswordInput
                    {...control}
                    autoComplete="new-password"
                    value={form.confirm}
                    onChange={(event) => set("confirm", event.target.value)}
                    onBlur={() => check("confirm")}
                  />
                )}
              </Field>
              <div className="mt-1 flex flex-col gap-3">
                <Checkbox
                  id="signup-acceptTerms"
                  checked={form.acceptTerms}
                  error={errors.acceptTerms}
                  onChange={(event) => set("acceptTerms", event.target.checked)}
                >
                  Li e aceito os{" "}
                  <Link href="/termos" target="_blank" rel="noopener noreferrer" className={LINK}>
                    Termos de Uso
                  </Link>
                  .
                </Checkbox>
                <Checkbox
                  id="signup-acceptPrivacy"
                  checked={form.acceptPrivacy}
                  error={errors.acceptPrivacy}
                  onChange={(event) => set("acceptPrivacy", event.target.checked)}
                >
                  Li e aceito a{" "}
                  <Link
                    href="/privacidade"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={LINK}
                  >
                    Política de Privacidade
                  </Link>
                  .
                </Checkbox>
              </div>
            </>
          ) : null}

          {formError ? <FormAlert>{formError}</FormAlert> : null}
        </div>

        <div className={cn("mt-7 flex gap-3", step === 0 && "flex-col")}>
          {step > 0 ? (
            <Button type="button" variant="outline" disabled={busy} onClick={() => goTo(step - 1)}>
              <ArrowLeft aria-hidden />
              Voltar
            </Button>
          ) : null}
          <Button type="submit" className={step > 0 ? "flex-1" : "w-full"} loading={busy}>
            {step < SIGNUP_STEPS.length - 1 ? "Continuar" : "Criar conta"}
            {step < SIGNUP_STEPS.length - 1 ? <ArrowRight aria-hidden /> : null}
          </Button>
        </div>
      </form>
      <p className="mt-6 text-center text-[15px] text-muted">
        Já tem conta?{" "}
        <Link href={withNext("/entrar", next)} className={LINK}>
          Entrar
        </Link>
      </p>
    </div>
  );
}
