"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { EventFields } from "@/components/custom-events/event-fields";
import { EventTypeIcon } from "@/components/events/event-icons";
import { isPlanLimit, PlanLimitNotice } from "@/components/plans/plan-limit";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Select } from "@/components/ui/select";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { ApiError, createCustomEvent, fetchLists, fetchPlan } from "@/lib/client-api";
import {
  EMPTY_FORM,
  eventFormBody,
  KIND_INFO,
  type CustomKind,
  type EventForm,
  type ListMode,
} from "@/lib/custom-events";
import { EVENTS_KEY } from "@/lib/events";
import { PASS_PRICES } from "@/lib/plans";

const noSubscription = () => () => {};

function draftKey(kind: CustomKind): string {
  return `wishly_event_draft_v1_${kind}`;
}

function readDraft(kind: CustomKind): EventForm {
  try {
    const raw = window.sessionStorage.getItem(draftKey(kind));
    if (!raw) return EMPTY_FORM;
    const value = JSON.parse(raw) as Partial<EventForm>;
    return {
      ...EMPTY_FORM,
      ...value,
      fields: value.fields && typeof value.fields === "object" ? value.fields : {},
    };
  } catch {
    return EMPTY_FORM;
  }
}

/** "Criar evento" for one custom kind. The draft survives a reload in the same tab. */
export function CreateEvent({ kind }: { kind: CustomKind }) {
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
        <Skeleton className="mt-6 h-12 w-full" />
        <Skeleton className="mt-6 h-12 w-full" />
      </LoadingRegion>
    );
  }
  return <CreateForm kind={kind} />;
}

const LIST_OPTIONS: { id: ListMode; label: string }[] = [
  { id: "none", label: "Sem lista por enquanto" },
  { id: "link", label: "Usar uma lista minha" },
  { id: "new", label: "Criar uma lista nova" },
];

function CreateForm({ kind }: { kind: CustomKind }) {
  const info = KIND_INFO[kind];
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<EventForm>(() => readDraft(kind));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const plan = useQuery({ queryKey: ["plan"], queryFn: fetchPlan, staleTime: 30_000 });
  const lists = useQuery({ queryKey: ["lists"], queryFn: fetchLists, staleTime: 30_000 });
  const ownLists = (lists.data ?? []).filter((list) => list.role === "owner");
  const limit = plan.data?.limits.ownLists ?? null;
  const canCreateList = !plan.data || limit === null || plan.data.usage.ownLists < limit;
  const isPlus = plan.data?.plan === "plus";

  useEffect(() => {
    try {
      window.sessionStorage.setItem(draftKey(kind), JSON.stringify(form));
    } catch {
      // Private mode: the form still works, it just does not survive a reload.
    }
  }, [form, kind]);

  const update = (changes: Partial<EventForm>) =>
    setForm((current) => ({ ...current, ...changes }));

  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => createCustomEvent(body),
    onSuccess: async (event) => {
      try {
        window.sessionStorage.removeItem(draftKey(kind));
      } catch {
        // Nothing to clean.
      }
      void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["lists"] });
      void queryClient.invalidateQueries({ queryKey: ["plan"] });
      router.push(`/eventos/${encodeURIComponent(event.id)}`);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const listMode = form.listMode === "new" && !canCreateList ? "none" : form.listMode;
    const result = eventFormBody(kind, { ...form, listMode });
    if (!result.ok) {
      setErrors(result.errors);
      const first = Object.keys(result.errors)[0];
      window.requestAnimationFrame(() =>
        document.getElementById(first === "listId" ? "event-list" : `event-${first}`)?.focus(),
      );
      return;
    }
    setErrors({});
    create.mutate({
      ...result.body,
      kind,
      list_id: listMode === "link" ? form.listId : null,
      new_list: listMode === "new",
    });
  }

  const error =
    create.error instanceof ApiError
      ? create.error.message
      : create.error
        ? "Não foi possível criar o evento."
        : null;

  return (
    <div className="mx-auto w-full max-w-[560px] pb-10">
      <Link
        href="/eventos/novo"
        className="inline-flex items-center gap-1 text-sm font-semibold text-muted"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Criar evento
      </Link>
      <h1 className="mt-3 flex items-center gap-2 font-display text-[32px] leading-[1.05] font-semibold">
        <EventTypeIcon kind={kind} className="size-7" />
        {info.label}
      </h1>
      <p className="mt-2 text-muted">
        {isPlus
          ? "Com o Wishly Plus o evento já nasce publicado, pronto para mandar o link."
          : `O evento fica como rascunho até você publicar, com o Wishly Plus ou o passe de evento (${PASS_PRICES.event.label}).`}
      </p>

      <form className="mt-6 flex flex-col gap-5" onSubmit={submit} noValidate>
        <EventFields kind={kind} form={form} errors={errors} onChange={update} />

        <fieldset className="flex flex-col gap-3 rounded-2xl bg-cream p-4">
          <legend className="float-left mb-1 w-full text-lg font-semibold">
            Lista de presentes
          </legend>
          <p className="text-sm text-muted">
            Os convidados veem os itens e reservam o que vão dar, sem precisar de conta.
          </p>
          {LIST_OPTIONS.map((option) => {
            const disabled = option.id === "new" && !canCreateList;
            return (
              <label
                key={option.id}
                className={`flex items-center gap-3 ${disabled ? "opacity-55" : "cursor-pointer"}`}
              >
                <input
                  type="radio"
                  name="event-list-mode"
                  value={option.id}
                  checked={form.listMode === option.id}
                  disabled={disabled}
                  onChange={() => update({ listMode: option.id })}
                  className="size-5 accent-accent"
                />
                <span>{option.label}</span>
              </label>
            );
          })}
          {!canCreateList ? (
            <p className="text-sm text-muted" data-testid="event-list-limit">
              No plano grátis você já tem {limit} listas. Use uma delas ou conheça o Wishly Plus.
            </p>
          ) : null}
          {form.listMode === "link" ? (
            <Field id="event-list" label="Qual lista" error={errors.listId}>
              {(control) => (
                <Select
                  {...control}
                  value={form.listId}
                  onChange={(event) => update({ listId: event.target.value })}
                >
                  <option value="">Escolha</option>
                  {ownLists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : null}
          {form.listMode === "new" ? (
            <p className="text-sm text-muted">
              Criamos uma lista com o nome do evento. Depois é só adicionar os itens nela.
            </p>
          ) : null}
        </fieldset>

        {error && isPlanLimit(create.error) ? (
          <PlanLimitNotice message={error} />
        ) : error ? (
          <FormAlert>{error}</FormAlert>
        ) : null}
        <Button type="submit" loading={create.isPending}>
          {isPlus ? "Criar e publicar" : "Criar rascunho"}
        </Button>
      </form>
    </div>
  );
}
