"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { UpdateSantaGroupBody } from "@/lib/client-api";
import {
  MAX_NAME,
  centsToInput,
  collapse,
  deleteNotice,
  eventTooEarly,
  expectedDeleteAfter,
  isoToLocalInput,
  localInputToIso,
  parseBudgetInput,
  type OrganizerGroup,
} from "@/lib/secret-santa";

/** Name, date and budget of a group. A new date moves the deletion date, shown before saving. */
export function GroupDetailsDialog({
  open,
  group,
  busy,
  onClose,
  onSave,
}: {
  open: boolean;
  group: OrganizerGroup;
  busy: boolean;
  onClose: () => void;
  onSave: (changes: UpdateSantaGroupBody) => void;
}) {
  return (
    <Modal open={open} title="Editar dados do grupo" onClose={onClose}>
      {open ? <DetailsForm group={group} busy={busy} onClose={onClose} onSave={onSave} /> : null}
    </Modal>
  );
}

function DetailsForm({
  group,
  busy,
  onClose,
  onSave,
}: {
  group: OrganizerGroup;
  busy: boolean;
  onClose: () => void;
  onSave: (changes: UpdateSantaGroupBody) => void;
}) {
  const [name, setName] = useState(group.name);
  const [eventLocal, setEventLocal] = useState(isoToLocalInput(group.eventAt));
  const [min, setMin] = useState(centsToInput(group.budgetMinCents));
  const [max, setMax] = useState(centsToInput(group.budgetMaxCents));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const eventAt = localInputToIso(eventLocal);
  const low = parseBudgetInput(min);
  const high = parseBudgetInput(max);

  function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!collapse(name)) found.name = "Dê um nome ao amigo secreto.";
    if (eventLocal && !eventAt) found.event = "Informe uma data válida.";
    else if (eventAt && eventTooEarly(eventAt)) found.event = "A data do evento já passou.";
    if (!low.ok) found.min = "Informe um valor como 50 ou 49,90.";
    if (!high.ok) found.max = "Informe um valor como 100 ou 99,90.";
    if (low.ok && high.ok && low.cents !== null && high.cents !== null && low.cents > high.cents) {
      found.max = "O máximo precisa ser maior que o mínimo.";
    }
    setErrors(found);
    if (Object.keys(found).length > 0 || !low.ok || !high.ok) return;
    onSave({
      name: collapse(name),
      event_at: eventAt,
      budget_min_cents: low.cents,
      budget_max_cents: high.cents,
    });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <h2 className="font-display text-2xl font-semibold">Editar dados</h2>
      <Field id="santa-edit-name" label="Nome do grupo" error={errors.name}>
        {(control) => (
          <Input
            {...control}
            value={name}
            maxLength={MAX_NAME}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </Field>
      <Field
        id="santa-edit-date"
        label="Data da troca"
        optional
        hint="Horário de Brasília."
        error={errors.event}
      >
        {(control) => (
          <Input
            {...control}
            type="datetime-local"
            value={eventLocal}
            onChange={(event) => setEventLocal(event.target.value)}
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="santa-edit-min" label="Valor mínimo" optional error={errors.min}>
          {(control) => (
            <Input
              {...control}
              inputMode="decimal"
              value={min}
              onChange={(event) => setMin(event.target.value)}
            />
          )}
        </Field>
        <Field id="santa-edit-max" label="Valor máximo" optional error={errors.max}>
          {(control) => (
            <Input
              {...control}
              inputMode="decimal"
              value={max}
              onChange={(event) => setMax(event.target.value)}
            />
          )}
        </Field>
      </div>
      <p className="text-sm text-muted">
        {deleteNotice(expectedDeleteAfter(eventAt, new Date(group.createdAt)), Boolean(eventAt))}
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy}>
          Salvar
        </Button>
      </div>
    </form>
  );
}
