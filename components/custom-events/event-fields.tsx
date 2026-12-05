"use client";

import type { ReactNode } from "react";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  BABY_SEXES,
  KIND_INFO,
  MAX_DESCRIPTION,
  MAX_LABEL,
  MAX_LOCATION,
  MAX_TITLE,
  type CustomKind,
  type EventForm,
  type FieldSpec,
} from "@/lib/custom-events";
import { looksLikeCpf, MAX_PIX_CITY, MAX_PIX_NAME } from "@/lib/pix";

export const textareaClass =
  "min-h-28 w-full rounded-lg border border-control bg-surface px-4 py-3 text-base text-ink outline-none placeholder:text-muted focus-visible:border-accent focus-visible:ring-[1.4px] focus-visible:ring-accent aria-[invalid=true]:border-danger";

/** An on/off switch drawn like the list settings ones. */
export function Switch({
  id,
  checked,
  disabled,
  label,
  hint,
  onChange,
}: {
  id: string;
  checked: boolean;
  disabled?: boolean;
  label: string;
  hint: ReactNode;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p id={`${id}-label`} className="font-semibold">
          {label}
        </p>
        <p className="mt-0.5 text-sm text-muted">{hint}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none disabled:opacity-55 ${checked ? "bg-accent" : "bg-control"}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`}
        />
      </button>
    </div>
  );
}

function KindField({
  spec,
  value,
  error,
  onChange,
}: {
  spec: FieldSpec;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = `event-${spec.name}`;
  if (spec.type === "sex") {
    return (
      <Field id={id} label={spec.label} optional={!spec.required} error={error}>
        {(control) => (
          <Select {...control} value={value} onChange={(event) => onChange(event.target.value)}>
            <option value="">Prefiro não dizer</option>
            {BABY_SEXES.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
    );
  }
  if (spec.type === "textarea") {
    return (
      <Field id={id} label={spec.label} optional={!spec.required} error={error}>
        {(control) => (
          <textarea
            {...control}
            className={textareaClass}
            value={value}
            maxLength={spec.max}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
      </Field>
    );
  }
  return (
    <Field id={id} label={spec.label} optional={!spec.required} error={error} hint={spec.hint}>
      {(control) => (
        <Input
          {...control}
          value={value}
          inputMode={
            spec.type === "money" ? "decimal" : spec.type === "age" ? "numeric" : undefined
          }
          maxLength={spec.max}
          autoComplete="off"
          placeholder={spec.placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}

/**
 * Everything the organizer fills in, for creating and editing: the common fields, the kind's own,
 * the Pix and the visibility switches. The list is chosen elsewhere (it differs between the two).
 */
export function EventFields({
  kind,
  form,
  errors,
  onChange,
  showRaised = false,
}: {
  kind: CustomKind;
  form: EventForm;
  errors: Record<string, string>;
  onChange: (changes: Partial<EventForm>) => void;
  /** The amount raised, marked by hand: only once the event exists. */
  showRaised?: boolean;
}) {
  const info = KIND_INFO[kind];
  const setField = (name: FieldSpec["name"], value: string) =>
    onChange({ fields: { ...form.fields, [name]: value } });
  return (
    <>
      {info.needsLabel ? (
        <Field
          id="event-label"
          label="Tipo de evento"
          error={errors.customLabel}
          hint="Por exemplo: formatura, casamento, churrasco."
        >
          {(control) => (
            <Input
              {...control}
              value={form.customLabel}
              maxLength={MAX_LABEL}
              autoComplete="off"
              onChange={(event) => onChange({ customLabel: event.target.value })}
            />
          )}
        </Field>
      ) : null}
      <Field id="event-title" label="Nome do evento" error={errors.title}>
        {(control) => (
          <Input
            {...control}
            value={form.title}
            maxLength={MAX_TITLE}
            autoComplete="off"
            placeholder={info.titlePlaceholder}
            onChange={(event) => onChange({ title: event.target.value })}
          />
        )}
      </Field>
      {info.fields.map((spec) => (
        <KindField
          key={spec.name}
          spec={spec}
          value={form.fields[spec.name] ?? ""}
          error={errors[spec.name]}
          onChange={(value) => setField(spec.name, value)}
        />
      ))}
      {info.hasGoal && showRaised ? (
        <Field
          id="event-raisedCents"
          label="Quanto já entrou"
          optional
          error={errors.raisedCents}
          hint="Você marca à mão: o dinheiro não passa pelo Wishly."
        >
          {(control) => (
            <Input
              {...control}
              inputMode="decimal"
              placeholder="R$ 0"
              value={form.fields.raisedCents ?? ""}
              onChange={(event) => setField("raisedCents", event.target.value)}
            />
          )}
        </Field>
      ) : null}
      <Field
        id="event-date"
        label={info.dateLabel}
        optional
        error={errors.startsAt}
        hint="Horário de Brasília."
      >
        {(control) => (
          <Input
            {...control}
            type="datetime-local"
            value={form.startsLocal}
            onChange={(event) => onChange({ startsLocal: event.target.value })}
          />
        )}
      </Field>
      <Field id="event-location" label="Local" optional error={errors.location}>
        {(control) => (
          <Input
            {...control}
            value={form.location}
            maxLength={MAX_LOCATION}
            placeholder="Endereço, salão ou link da chamada"
            onChange={(event) => onChange({ location: event.target.value })}
          />
        )}
      </Field>
      <Field id="event-description" label="Descrição" optional error={errors.description}>
        {(control) => (
          <textarea
            {...control}
            className={textareaClass}
            value={form.description}
            maxLength={MAX_DESCRIPTION}
            onChange={(event) => onChange({ description: event.target.value })}
          />
        )}
      </Field>

      <fieldset className="flex flex-col gap-4 rounded-2xl bg-cream p-4">
        <legend className="float-left mb-1 w-full text-lg font-semibold">
          Pix {info.pixRequired ? null : <span className="font-normal text-muted">(opcional)</span>}
        </legend>
        <p className="text-sm text-muted">
          A página mostra a chave e um QR code. O dinheiro vai direto para você; o Wishly não recebe
          nada.
        </p>
        <Field
          id="event-pix-key"
          label="Chave Pix"
          optional={!info.pixRequired}
          error={errors.pixKey}
          hint={
            looksLikeCpf(form.pixKey)
              ? "Sua chave vai aparecer para quem tiver o link. Prefira uma chave aleatória."
              : "CPF, CNPJ, e-mail, celular com DDD ou chave aleatória."
          }
        >
          {(control) => (
            <Input
              {...control}
              value={form.pixKey}
              autoComplete="off"
              onChange={(event) => onChange({ pixKey: event.target.value })}
            />
          )}
        </Field>
        {form.pixKey.trim() ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="event-pix-name" label="Nome de quem recebe" error={errors.pixName}>
              {(control) => (
                <Input
                  {...control}
                  value={form.pixName}
                  maxLength={MAX_PIX_NAME}
                  onChange={(event) => onChange({ pixName: event.target.value })}
                />
              )}
            </Field>
            <Field id="event-pix-city" label="Cidade" error={errors.pixCity}>
              {(control) => (
                <Input
                  {...control}
                  value={form.pixCity}
                  maxLength={MAX_PIX_CITY}
                  onChange={(event) => onChange({ pixCity: event.target.value })}
                />
              )}
            </Field>
          </div>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-4 rounded-2xl bg-cream p-4">
        <Switch
          id="event-show-guests"
          checked={form.showGuests}
          label="Mostrar quem confirmou"
          hint="Quem abre o link vê os nomes de quem vai ou talvez vá."
          onChange={(value) => onChange({ showGuests: value })}
        />
        <Switch
          id="event-show-messages"
          checked={form.showMessages}
          label="Mostrar recados"
          hint="Os recados aparecem na página do evento. Você pode apagar qualquer um."
          onChange={(value) => onChange({ showMessages: value })}
        />
        <Switch
          id="event-digest"
          checked={form.emailDigest}
          label="Receber resumo diário por e-mail"
          hint="Um e-mail por dia quando alguém responde. Os avisos no sino continuam."
          onChange={(value) => onChange({ emailDigest: value })}
        />
      </div>
    </>
  );
}
