"use client";

import { useState, type FormEvent, type ReactNode } from "react";

import { EventPass } from "@/components/plans/event-pass";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ApiError, renameList, updateListSettings } from "@/lib/client-api";
import type { WishList } from "@/lib/domain";
import {
  BUDGET_CURRENCIES,
  LIST_NAME_MAX,
  budgetInputText,
  buildSettingsBody,
  parseListName,
} from "@/lib/list-settings";

function Switch({
  id,
  checked,
  disabled,
  label,
  hint,
  onChange,
}: {
  id: string;
  checked: boolean;
  disabled: boolean;
  label: string;
  hint: ReactNode;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="mt-4 flex items-start justify-between gap-4">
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

export function ListSettingsDialog({
  list,
  open = true,
  onClose,
  onSaved,
  onExited,
}: {
  list: WishList;
  open?: boolean;
  onExited?: () => void;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [name, setName] = useState(list.name);
  const [budgetText, setBudgetText] = useState(budgetInputText(list.budget));
  const [currency, setCurrency] = useState(
    BUDGET_CURRENCIES.includes(list.budgetCurrency ?? "") ? (list.budgetCurrency ?? "BRL") : "BRL",
  );
  const [reservationsEnabled, setReservationsEnabled] = useState(list.reservationsEnabled);
  const [showReservations, setShowReservations] = useState(list.showReservations);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsedName = parseListName(name);
    if (!parsedName.ok) {
      setError(parsedName.message);
      return;
    }
    const built = buildSettingsBody({
      budgetText,
      currency,
      reservationsEnabled,
      showReservations,
    });
    if (!built.ok) {
      setError(built.message);
      return;
    }
    setBusy(true);
    setError(null);
    let renamed = false;
    try {
      if (parsedName.value !== list.name) {
        await renameList(list.id, parsedName.value);
        renamed = true;
      }
      await updateListSettings(list.id, built.body);
      await onSaved();
      onClose();
    } catch (reason) {
      // The name was already saved: refresh so the screen does not show the old one.
      if (renamed) await onSaved();
      setError(reason instanceof ApiError ? reason.message : "Não foi possível salvar os ajustes.");
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Ajustes da lista"
      onClose={busy ? () => {} : onClose}
      onExited={onExited}
    >
      <h2 className="font-display text-2xl font-semibold">Ajustes da lista</h2>
      <form onSubmit={(event) => void submit(event)} noValidate>
        <label htmlFor="list-name" className="mt-4 mb-1 block text-sm font-semibold text-muted">
          Nome da lista
        </label>
        <Input
          id="list-name"
          value={name}
          maxLength={LIST_NAME_MAX}
          disabled={busy}
          onChange={(event) => setName(event.target.value)}
        />
        <label htmlFor="list-budget" className="mt-4 mb-1 block text-sm font-semibold text-muted">
          Orçamento (deixe em branco para não usar)
        </label>
        <div className="flex gap-2">
          <Input
            id="list-budget"
            inputMode="decimal"
            value={budgetText}
            placeholder="0,00"
            disabled={busy}
            onChange={(event) => setBudgetText(event.target.value)}
          />
          <select
            aria-label="Moeda do orçamento"
            value={currency}
            disabled={busy}
            onChange={(event) => setCurrency(event.target.value)}
            className="h-12 w-28 shrink-0 rounded-lg border border-control bg-surface px-3 text-base text-ink outline-none focus-visible:border-accent"
          >
            {BUDGET_CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
        <Switch
          id="list-reservations"
          checked={reservationsEnabled}
          disabled={busy}
          label="Permitir reservas"
          hint="Quem recebe o link pode marcar “Eu vou dar esse”."
          onChange={setReservationsEnabled}
        />
        <Switch
          id="list-show-reservations"
          checked={showReservations}
          disabled={busy}
          label="Mostrar reservas para mim"
          hint="Desligado, você não vê o que já foi reservado e mantém a surpresa."
          onChange={setShowReservations}
        />
        <p className="mt-4 min-h-6 text-sm text-danger" role="alert">
          {error}
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Salvando…" : "Salvar"}
          </Button>
        </div>
      </form>
      <EventPass kind="list" targetId={list.id} className="mt-5" />
    </Modal>
  );
}
