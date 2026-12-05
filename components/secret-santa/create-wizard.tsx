"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";

import { useSessionUser } from "@/components/app-shell";
import { SANTA_GROUPS_KEY } from "@/components/secret-santa/groups-page";
import { EVENTS_KEY } from "@/lib/events";
import { ExclusionsEditor, type ExclusionPair } from "@/components/secret-santa/exclusions-editor";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { isPlanLimit, PlanLimitNotice } from "@/components/plans/plan-limit";
import { Stepper } from "@/components/ui/stepper";
import { ApiError, createSantaGroup } from "@/lib/client-api";
import {
  MAX_NAME,
  MAX_PARTICIPANTS,
  budgetLabel,
  collapse,
  deleteNotice,
  eventTooEarly,
  withOrganizer,
  expectedDeleteAfter,
  formatEventDate,
  localInputToIso,
  nameKey,
  parseBudgetInput,
  parsePastedNames,
} from "@/lib/secret-santa";

const STEPS = [
  { id: "group", label: "Grupo" },
  { id: "people", label: "Pessoas" },
  { id: "review", label: "Revisão" },
] as const;

const DRAFT_KEY = "wishly_santa_draft_v1";

type Draft = {
  step: number;
  name: string;
  eventLocal: string;
  budgetMin: string;
  budgetMax: string;
  names: string[];
  allowSelfJoin: boolean;
  avoidReciprocal: boolean | null;
  pairs: ExclusionPair[];
  /** "Eu também participo": the organizer takes part, tied to their account. */
  joinMe: boolean;
  /** The organizer's name in the group; null means the account's name. */
  myName: string | null;
};

const EMPTY: Draft = {
  step: 0,
  name: "",
  eventLocal: "",
  budgetMin: "",
  budgetMax: "",
  names: [],
  allowSelfJoin: true,
  avoidReciprocal: null,
  pairs: [],
  joinMe: true,
  myName: null,
};

function readDraft(): Draft {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return EMPTY;
    const value = JSON.parse(raw) as Partial<Draft>;
    return {
      ...EMPTY,
      ...value,
      names: Array.isArray(value.names) ? value.names.filter((n) => typeof n === "string") : [],
      pairs: Array.isArray(value.pairs) ? value.pairs : [],
      joinMe: value.joinMe !== false,
      myName: typeof value.myName === "string" ? value.myName : null,
      step: typeof value.step === "number" ? Math.min(Math.max(value.step, 0), 2) : 0,
    };
  } catch {
    return EMPTY;
  }
}

const textareaClass =
  "min-h-32 w-full rounded-lg border border-control bg-surface px-4 py-3 text-base text-ink outline-none placeholder:text-muted focus-visible:border-accent focus-visible:ring-[1.4px] focus-visible:ring-accent";

const noSubscription = () => () => {};

/** The three steps to create a group. The draft survives going back and a reload in the same tab. */
export function CreateSantaWizard() {
  // sessionStorage exists only in the browser; the server renders the empty frame.
  const inBrowser = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  if (!inBrowser) {
    return (
      <LoadingRegion label="Abrindo o formulário" className="mx-auto w-full max-w-[560px]">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-4 h-9 w-64" />
        <Skeleton className="mt-6 h-20 w-full" />
        <Skeleton className="mt-6 h-12 w-full" />
      </LoadingRegion>
    );
  }
  return <Wizard />;
}

function Wizard() {
  const user = useSessionUser();
  const router = useRouter();
  const queryClient = useQueryClient();
  // Mounted only in the browser (see CreateSantaWizard), so the saved draft can be read at once.
  const [draft, setDraft] = useState<Draft>(readDraft);
  const [paste, setPaste] = useState("");
  const [single, setSingle] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Private mode: the wizard still works, it just does not survive a reload.
    }
  }, [draft]);

  const update = (changes: Partial<Draft>) => setDraft((current) => ({ ...current, ...changes }));
  const myName = draft.myName ?? user.name;
  const group = withOrganizer(draft.names, draft.joinMe, myName);
  const everyone = group.participants;
  const me = group.organizerIndex === null ? null : everyone[group.organizerIndex];
  const people = everyone.map((name) => ({ id: nameKey(name), name }));
  const avoid = draft.avoidReciprocal ?? everyone.length >= 4;
  const eventAt = localInputToIso(draft.eventLocal);
  const low = parseBudgetInput(draft.budgetMin);
  const high = parseBudgetInput(draft.budgetMax);

  const create = useMutation({
    mutationFn: () => {
      const index = new Map(people.map((person, position) => [person.id, position]));
      return createSantaGroup({
        name: collapse(draft.name),
        event_at: eventAt,
        budget_min_cents: low.ok ? low.cents : null,
        budget_max_cents: high.ok ? high.cents : null,
        allow_self_join: draft.allowSelfJoin,
        avoid_reciprocal: avoid,
        participants: everyone,
        organizer_index: group.organizerIndex,
        exclusions: draft.pairs
          .map(([giver, receiver]) => [index.get(giver), index.get(receiver)])
          .filter((pair): pair is [number, number] => pair.every((value) => value !== undefined)),
      });
    },
    onSuccess: async (group) => {
      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // Nothing to clean.
      }
      await queryClient.invalidateQueries({ queryKey: SANTA_GROUPS_KEY });
      void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
      router.push(`/amigo-secreto/${encodeURIComponent(group.id)}`);
    },
  });

  function go(step: number) {
    update({ step });
    window.requestAnimationFrame(() => heading.current?.focus());
  }

  function validateGroup(): boolean {
    const found: Record<string, string> = {};
    const name = collapse(draft.name);
    if (!name) found.name = "Dê um nome ao amigo secreto.";
    else if (name.length > MAX_NAME) found.name = `Use até ${MAX_NAME} caracteres.`;
    if (draft.eventLocal && !eventAt) found.event = "Informe uma data válida.";
    if (eventAt && eventTooEarly(eventAt)) found.event = "A data do evento já passou.";
    if (!low.ok) found.budgetMin = "Informe um valor como 50 ou 49,90.";
    if (!high.ok) found.budgetMax = "Informe um valor como 100 ou 99,90.";
    if (low.ok && high.ok && low.cents !== null && high.cents !== null && low.cents > high.cents) {
      found.budgetMax = "O máximo precisa ser maior que o mínimo.";
    }
    setErrors(found);
    return Object.keys(found).length === 0;
  }

  function addNames(text: string): boolean {
    const result = parsePastedNames(text, draft.names);
    if (result.names.length > 0) update({ names: [...draft.names, ...result.names] });
    setNotice(
      result.skipped.length > 0
        ? `Não incluímos: ${result.skipped.join(", ")} (nome repetido, com mais de ${MAX_NAME} letras ou grupo cheio).`
        : null,
    );
    return result.names.length > 0;
  }

  function removeName(name: string) {
    const key = nameKey(name);
    update({
      names: draft.names.filter((entry) => entry !== name),
      pairs: draft.pairs.filter(([giver, receiver]) => giver !== key && receiver !== key),
    });
  }

  function submitGroup(event: FormEvent) {
    event.preventDefault();
    if (validateGroup()) go(1);
  }

  function submitPeople(event: FormEvent) {
    event.preventDefault();
    if (draft.joinMe && !collapse(myName)) return;
    if (paste.trim()) {
      addNames(paste);
      setPaste("");
    }
    go(2);
  }

  const budget = budgetLabel(low.ok ? low.cents : null, high.ok ? high.cents : null);
  const error =
    create.error instanceof ApiError
      ? create.error.message
      : create.error
        ? "Não foi possível criar o grupo."
        : null;

  return (
    <div className="mx-auto w-full max-w-[560px] pb-10">
      <Link
        href="/amigo-secreto"
        className="inline-flex items-center gap-1 text-sm font-semibold text-muted"
      >
        <ArrowLeft className="size-4" />
        Amigo secreto
      </Link>
      <h1
        ref={heading}
        tabIndex={-1}
        className="mt-3 font-display text-[32px] leading-[1.05] font-semibold outline-none"
      >
        Criar amigo secreto
      </h1>
      <div className="mt-5">
        <Stepper steps={STEPS} current={draft.step} label="do amigo secreto" />
      </div>

      {draft.step === 0 ? (
        <form className="mt-6 flex flex-col gap-5" onSubmit={submitGroup} noValidate>
          <Field id="santa-name" label="Nome do grupo" error={errors.name}>
            {(control) => (
              <Input
                {...control}
                value={draft.name}
                maxLength={MAX_NAME}
                autoComplete="off"
                placeholder="Família, Firma, Amigos da escola…"
                onChange={(event) => update({ name: event.target.value })}
              />
            )}
          </Field>
          <Field
            id="santa-date"
            label="Data da troca"
            optional
            error={errors.event}
            hint="Horário de Brasília."
          >
            {(control) => (
              <Input
                {...control}
                type="datetime-local"
                value={draft.eventLocal}
                onChange={(event) => update({ eventLocal: event.target.value })}
              />
            )}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="santa-min" label="Valor mínimo" optional error={errors.budgetMin}>
              {(control) => (
                <Input
                  {...control}
                  inputMode="decimal"
                  placeholder="R$ 50"
                  value={draft.budgetMin}
                  onChange={(event) => update({ budgetMin: event.target.value })}
                />
              )}
            </Field>
            <Field id="santa-max" label="Valor máximo" optional error={errors.budgetMax}>
              {(control) => (
                <Input
                  {...control}
                  inputMode="decimal"
                  placeholder="R$ 100"
                  value={draft.budgetMax}
                  onChange={(event) => update({ budgetMax: event.target.value })}
                />
              )}
            </Field>
          </div>
          <p className="text-sm text-muted">Valor e data dá para combinar depois.</p>
          <Button type="submit">Continuar</Button>
        </form>
      ) : null}

      {draft.step === 1 ? (
        <form className="mt-6 flex flex-col gap-5" onSubmit={submitPeople} noValidate>
          <Field
            id="santa-paste"
            label="Quem participa"
            hint="Cole a lista, um nome por linha. Você também pode participar."
          >
            {(control) => (
              <textarea
                {...control}
                className={textareaClass}
                value={paste}
                placeholder={"Ana\nBia\nCaio"}
                onChange={(event) => setPaste(event.target.value)}
              />
            )}
          </Field>
          <Button
            type="button"
            variant="outline"
            disabled={!paste.trim()}
            onClick={() => {
              if (addNames(paste)) setPaste("");
            }}
          >
            Adicionar nomes
          </Button>
          <div className="flex items-end gap-2">
            <Field id="santa-single" label="Ou um de cada vez" className="flex-1">
              {(control) => (
                <Input
                  {...control}
                  value={single}
                  maxLength={MAX_NAME}
                  autoComplete="off"
                  onChange={(event) => setSingle(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      if (single.trim() && addNames(single)) setSingle("");
                    }
                  }}
                />
              )}
            </Field>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label="Adicionar pessoa"
              disabled={!single.trim()}
              onClick={() => {
                if (addNames(single)) setSingle("");
              }}
            >
              <Plus />
            </Button>
          </div>
          {notice ? <FormAlert kind="info">{notice}</FormAlert> : null}

          <div className="rounded-2xl bg-cream p-4">
            <Checkbox
              checked={draft.joinMe}
              onChange={(event) => update({ joinMe: event.target.checked })}
            >
              Eu também participo
            </Checkbox>
            {draft.joinMe ? (
              <Field
                id="santa-my-name"
                label="Seu nome no grupo"
                className="mt-3"
                error={!collapse(myName) ? "Informe o seu nome." : null}
                hint={
                  group.matched
                    ? `Você já está na lista como ${me}.`
                    : "Você entra pela sua conta, sem precisar do link."
                }
              >
                {(control) => (
                  <Input
                    {...control}
                    value={myName}
                    maxLength={MAX_NAME}
                    autoComplete="off"
                    onChange={(event) => update({ myName: event.target.value })}
                  />
                )}
              </Field>
            ) : null}
          </div>

          <div>
            <p className="text-sm font-semibold">
              {everyone.length === 1 ? "1 pessoa" : `${everyone.length} pessoas`}
              <span className="font-normal text-muted"> (até {MAX_PARTICIPANTS})</span>
            </p>
            {everyone.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-2" aria-label="Pessoas no grupo">
                {me && !group.matched ? (
                  <li className="flex h-12 items-center rounded-full bg-accent/10 px-4 text-sm font-semibold">
                    {me} (você)
                  </li>
                ) : null}
                {draft.names.map((name) => (
                  <li
                    key={name}
                    className="flex items-center rounded-full bg-cream ps-4 text-sm font-semibold"
                  >
                    {name}
                    {group.matched && name === me ? " (você)" : ""}
                    <button
                      type="button"
                      aria-label={`Tirar ${name}`}
                      onClick={() => removeName(name)}
                      className="flex size-12 items-center justify-center rounded-full text-muted hover:text-danger"
                    >
                      <X className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <Checkbox
            checked={draft.allowSelfJoin}
            onChange={(event) => update({ allowSelfJoin: event.target.checked })}
          >
            Deixar entrar pelo link quem não está na lista
          </Checkbox>

          {everyone.length >= 4 ? (
            <>
              <Checkbox
                checked={avoid}
                onChange={(event) => update({ avoidReciprocal: event.target.checked })}
              >
                Evitar troca direta (A tira B e B tira A)
              </Checkbox>
              <details className="rounded-2xl bg-cream p-4" open={draft.pairs.length > 0}>
                <summary className="cursor-pointer py-2 font-semibold">
                  Restrições{draft.pairs.length > 0 ? ` (${draft.pairs.length})` : ""}
                </summary>
                <div className="mt-3">
                  <ExclusionsEditor
                    people={people}
                    pairs={draft.pairs}
                    onChange={(pairs) => update({ pairs })}
                  />
                </div>
              </details>
            </>
          ) : null}

          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => go(0)}>
              Voltar
            </Button>
            <Button type="submit" className="flex-1">
              Continuar
            </Button>
          </div>
        </form>
      ) : null}

      {draft.step === 2 ? (
        <div className="mt-6 flex flex-col gap-4">
          <dl className="grid gap-3 rounded-2xl bg-cream p-5 text-[15px]">
            <div>
              <dt className="text-sm text-muted">Grupo</dt>
              <dd className="font-semibold">{collapse(draft.name)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Data</dt>
              <dd>{eventAt ? formatEventDate(eventAt) : "A combinar"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Valor do presente</dt>
              <dd>{budget ?? "A combinar"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Pessoas</dt>
              <dd>
                {everyone.length > 0 ? everyone.join(", ") : "Ninguém ainda"}
                {draft.allowSelfJoin ? " · outras podem entrar pelo link" : ""}
              </dd>
            </div>
            {me ? (
              <div>
                <dt className="text-sm text-muted">Você</dt>
                <dd>Você participa como {me}</dd>
              </div>
            ) : null}
            {draft.pairs.length > 0 ? (
              <div>
                <dt className="text-sm text-muted">Restrições</dt>
                <dd>{draft.pairs.length}</dd>
              </div>
            ) : null}
          </dl>
          <p className="text-sm text-muted">
            {deleteNotice(expectedDeleteAfter(eventAt), Boolean(eventAt))}
          </p>
          {error && isPlanLimit(create.error) ? (
            <PlanLimitNotice message={error} />
          ) : error ? (
            <FormAlert>{error}</FormAlert>
          ) : null}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={create.isPending}
              onClick={() => go(1)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              className="flex-1"
              loading={create.isPending}
              onClick={() => create.mutate()}
            >
              Criar
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
