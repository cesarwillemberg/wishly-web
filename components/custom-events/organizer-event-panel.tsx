"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarDays,
  Copy,
  ExternalLink,
  Lock,
  MapPin,
  MessageCircle,
  Pencil,
  Send,
  Ticket,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";

import { EventFields } from "@/components/custom-events/event-fields";
import { GoalBar } from "@/components/custom-events/goal-bar";
import { PixCard } from "@/components/custom-events/pix-card";
import { EventTypeIcon } from "@/components/events/event-icons";
import { PASS_METHOD_HINTS } from "@/components/plans/event-pass";
import { PaymentMethodChoice } from "@/components/plans/payment-method-choice";
import { isPlanLimit, PlanLimitNotice } from "@/components/plans/plan-limit";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormAlert } from "@/components/ui/form-alert";
import { LoadError } from "@/components/ui/load-error";
import { Select } from "@/components/ui/select";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import {
  ApiError,
  deleteCustomEvent,
  eventAction,
  fetchCustomEvent,
  fetchLists,
  fetchOffers,
  fetchPlan,
  linkEventList,
  newEventList,
  removeGuest,
  removeGuestMessage,
  startCheckout,
  updateCustomEvent,
} from "@/lib/client-api";
import {
  answerLabel,
  babySexLabel,
  deleteNoticeFor,
  eventFormBody,
  eventKindLabel,
  eventPagePath,
  formFromEvent,
  inviteText,
  KIND_INFO,
  type EventForm,
  type OrganizerEvent,
} from "@/lib/custom-events";
import { EVENTS_KEY } from "@/lib/events";
import { DEFAULT_METHOD, formatCents, PASS_PRICES, type PaymentMethod } from "@/lib/plans";
import { formatEventDate, isoToLocalInput, waMeHref } from "@/lib/secret-santa";

export function customEventKey(id: string) {
  return ["custom-event", id] as const;
}

const noSubscription = () => () => {};

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

type Feedback = { kind: "success" | "error"; text: string; plan?: boolean } | null;

const SECTION = "mt-5 rounded-2xl bg-cream p-5";

/** The organizer's page of one custom event. */
export function OrganizerEventPanel({ eventId }: { eventId: string }) {
  const query = useQuery({
    queryKey: customEventKey(eventId),
    queryFn: () => fetchCustomEvent(eventId),
  });
  if (query.isPending) {
    return (
      <LoadingRegion label="Abrindo o evento" className="mx-auto w-full max-w-[640px]">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-4 h-9 w-64" />
        <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
      </LoadingRegion>
    );
  }
  if (query.isError) {
    return (
      <div className="mx-auto w-full max-w-[640px]">
        <BackLink />
        <LoadError
          className="mt-6"
          message={
            query.error instanceof ApiError
              ? query.error.message
              : "Não foi possível carregar o evento."
          }
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }
  return <Panel event={query.data} />;
}

function BackLink() {
  return (
    <Link
      href="/eventos"
      className="inline-flex items-center gap-1 text-sm font-semibold text-muted"
    >
      <ArrowLeft aria-hidden className="size-4" />
      Meus eventos
    </Link>
  );
}

function errorText(reason: unknown, fallback: string): string {
  return reason instanceof ApiError ? reason.message : fallback;
}

function Panel({ event }: { event: OrganizerEvent }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const origin = useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => "",
  );
  const link = origin ? `${origin}${eventPagePath(event.slug)}` : "";
  const info = KIND_INFO[event.kind];

  function store(next: OrganizerEvent) {
    queryClient.setQueryData(customEventKey(next.id), next);
    void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
  }

  async function run(action: () => Promise<OrganizerEvent>, success: string, fallback: string) {
    setBusy(true);
    setFeedback(null);
    try {
      store(await action());
      setFeedback({ kind: "success", text: success });
      return true;
    } catch (reason) {
      setFeedback({ kind: "error", text: errorText(reason, fallback), plan: isPlanLimit(reason) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const remove = useMutation({
    mutationFn: () => deleteCustomEvent(event.id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: customEventKey(event.id) });
      void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
      router.push("/eventos");
    },
  });

  const published = event.status !== "draft";
  const goal = info.hasGoal ? event.details.goalCents : null;

  return (
    <div className="mx-auto w-full max-w-[640px] pb-10">
      <BackLink />
      <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-muted">
        <EventTypeIcon kind={event.kind} className="size-5" />
        {eventKindLabel(event)}
      </p>
      <h1 className="mt-1 font-display text-[32px] leading-[1.05] font-semibold break-words">
        {event.title}
      </h1>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span
          className="rounded-full bg-chip px-2 py-1 text-xs font-bold text-ink"
          data-testid="event-status"
        >
          {event.status === "draft"
            ? "Rascunho"
            : event.status === "closed"
              ? "Encerrado"
              : "Publicado"}
        </span>
        {event.startsAt ? (
          <span className="inline-flex items-center gap-1 text-muted">
            <CalendarDays aria-hidden className="size-4" />
            {formatEventDate(event.startsAt)}
          </span>
        ) : null}
      </p>

      {feedback ? (
        <div className="mt-4">
          {feedback.plan ? (
            <PlanLimitNotice message={feedback.text} />
          ) : (
            <FormAlert kind={feedback.kind}>{feedback.text}</FormAlert>
          )}
        </div>
      ) : null}

      {!published ? (
        <section aria-labelledby="event-publish" className={SECTION}>
          <h2 id="event-publish" className="text-lg font-semibold">
            Publicar
          </h2>
          <p className="mt-1 text-sm text-muted">
            Enquanto é rascunho, só você vê o evento e o link não abre para ninguém.
          </p>
          {event.canPublish ? (
            <Button
              type="button"
              className="mt-4"
              loading={busy}
              onClick={() =>
                void run(
                  () => eventAction(event.id, "publish"),
                  "Evento publicado. Agora é só mandar o link.",
                  "Não foi possível publicar agora.",
                )
              }
            >
              <Send />
              Publicar evento
            </Button>
          ) : (
            <PassCheckout
              eventId={event.id}
              label="Publicar evento"
              explain="Publique só este evento com um pagamento único, ou assine o Wishly Plus para publicar quantos quiser."
            />
          )}
        </section>
      ) : null}

      {published && !event.writable ? (
        <section aria-labelledby="event-locked" className={SECTION}>
          <h2 id="event-locked" className="flex items-center gap-2 text-lg font-semibold">
            <Lock aria-hidden className="size-5" />
            Só para leitura
          </h2>
          <p className="mt-1 text-sm text-muted">
            O Wishly Plus terminou. A página continua no ar e os convidados ainda respondem, mas
            você não edita mais o evento.
          </p>
          <PassCheckout
            eventId={event.id}
            label="Liberar edição"
            explain="Um pagamento único libera a edição deste evento até ele ser apagado."
          />
        </section>
      ) : null}

      {published ? (
        <section aria-labelledby="event-invite" className={SECTION}>
          <h2 id="event-invite" className="text-lg font-semibold">
            Convide
          </h2>
          <p className="mt-1 text-sm text-muted">
            {event.status === "closed"
              ? "As respostas estão encerradas. A página continua visível, e a lista segue aceitando reservas."
              : "Quem abre o link confirma presença e deixa um recado, sem precisar de conta."}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button asChild className="sm:flex-1">
              <a
                href={link ? waMeHref(inviteText(event.title, link)) : "#"}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle />
                Convidar pelo WhatsApp
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () =>
                setFeedback(
                  (await copy(link))
                    ? { kind: "success", text: "Link copiado." }
                    : { kind: "error", text: "Não foi possível copiar. Selecione o link abaixo." },
                )
              }
            >
              <Copy />
              Copiar link
            </Button>
          </div>
          <p className="mt-3 text-sm break-all text-muted" data-testid="event-link">
            {link}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild variant="ghost" size="sm">
              <a href={eventPagePath(event.slug)} target="_blank" rel="noopener noreferrer">
                <ExternalLink />
                Ver a página
              </a>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() =>
                void run(
                  () => eventAction(event.id, event.status === "closed" ? "reopen" : "close"),
                  event.status === "closed" ? "Respostas reabertas." : "Respostas encerradas.",
                  "Não foi possível concluir agora.",
                )
              }
            >
              {event.status === "closed"
                ? "Reabrir respostas"
                : event.kind === "vaquinha"
                  ? "Encerrar vaquinha"
                  : "Encerrar presença"}
            </Button>
          </div>
        </section>
      ) : null}

      {goal ? (
        <section aria-labelledby="event-goal" className={SECTION}>
          <h2 id="event-goal" className="text-lg font-semibold">
            Meta
          </h2>
          <GoalBar raised={event.details.raisedCents} goal={goal} />
          <p className="mt-2 text-sm text-muted">
            Atualize “Quanto já entrou” em Editar quando receber um Pix.
          </p>
        </section>
      ) : null}

      <section aria-labelledby="event-details" className={SECTION}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="event-details" className="text-lg font-semibold">
            Detalhes
          </h2>
          {!editing ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!event.writable}
              onClick={() => {
                setFeedback(null);
                setEditing(true);
              }}
            >
              <Pencil />
              Editar
            </Button>
          ) : null}
        </div>
        {editing ? (
          <EditForm
            event={event}
            onCancel={() => setEditing(false)}
            onSaved={(next) => {
              store(next);
              setEditing(false);
              setFeedback({ kind: "success", text: "Evento salvo." });
            }}
          />
        ) : (
          <Details event={event} />
        )}
      </section>

      <ListSection event={event} busy={busy} run={run} />

      {event.pix ? <PixCard pix={event.pix} className="mt-5" /> : null}

      <GuestsSection event={event} busy={busy} run={run} />

      <section aria-labelledby="event-delete" className={SECTION}>
        <h2 id="event-delete" className="text-lg font-semibold">
          Apagar
        </h2>
        <p className="mt-1 text-sm text-muted">{deleteNoticeFor(event)}</p>
        <Button
          type="button"
          variant="danger"
          className="mt-3"
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 />
          Apagar evento
        </Button>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title="Apagar este evento?"
        description="A página sai do ar e as respostas e recados são apagados. A lista vinculada continua sua."
        confirmLabel="Apagar"
        busy={remove.isPending}
        error={remove.error ? errorText(remove.error, "Não foi possível apagar agora.") : null}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

function Details({ event }: { event: OrganizerEvent }) {
  const rows: [string, string][] = [];
  const d = event.details;
  if (event.kind === "cha_de_bebe") {
    if (d.babyName) rows.push(["Nome do bebê", d.babyName]);
    const sex = babySexLabel(d.babySex);
    if (sex) rows.push(["Menino ou menina", sex]);
  }
  if (event.kind === "aniversario") {
    if (d.personName) rows.push(["Quem faz aniversário", d.personName]);
    if (d.turningAge !== null) rows.push(["Idade", `${d.turningAge} anos`]);
  }
  if (event.kind === "vaquinha" && d.goalText) rows.push(["Para que é", d.goalText]);
  if (event.kind === "ajuda") {
    if (d.beneficiary) rows.push(["Para quem", d.beneficiary]);
    if (d.reason) rows.push(["Motivo", d.reason]);
  }
  if (event.kind === "doacao") {
    if (d.cause) rows.push(["Causa", d.cause]);
    if (d.dropOff) rows.push(["Onde entregar", d.dropOff]);
  }
  return (
    <div className="mt-3 flex flex-col gap-3 text-sm">
      {event.location ? (
        <p className="flex items-start gap-2">
          <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
          <span className="break-words">{event.location}</span>
        </p>
      ) : null}
      {rows.length > 0 ? (
        <dl className="grid gap-2 sm:grid-cols-[max-content_1fr] sm:gap-x-4">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd className="break-words whitespace-pre-line">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {event.description ? (
        <p className="break-words whitespace-pre-line">{event.description}</p>
      ) : null}
      <p className="text-muted">
        {event.showGuests ? "Quem confirmou aparece na página." : "Só você vê quem confirmou."}{" "}
        {event.showMessages ? "Os recados aparecem na página." : "Só você vê os recados."}{" "}
        {event.emailDigest ? "Resumo diário por e-mail ligado." : "Resumo por e-mail desligado."}
      </p>
    </div>
  );
}

function EditForm({
  event,
  onCancel,
  onSaved,
}: {
  event: OrganizerEvent;
  onCancel: () => void;
  onSaved: (event: OrganizerEvent) => void;
}) {
  const [form, setForm] = useState<EventForm>(() => formFromEvent(event, isoToLocalInput));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => updateCustomEvent(event.id, body),
    onSuccess: onSaved,
  });

  function submit(submitted: FormEvent) {
    submitted.preventDefault();
    // A date that already passed stays as it is: only a new date is checked and sent.
    const sameDate = form.startsLocal === isoToLocalInput(event.startsAt);
    const result = eventFormBody(event.kind, form, sameDate ? new Date(0) : new Date());
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    const body = { ...result.body };
    if (sameDate) delete body.starts_at;
    if (!KIND_INFO[event.kind].needsLabel) delete body.custom_label;
    save.mutate(body);
  }

  return (
    <form className="mt-4 flex flex-col gap-5" onSubmit={submit} noValidate>
      <EventFields
        kind={event.kind}
        form={form}
        errors={errors}
        onChange={(changes) => setForm((current) => ({ ...current, ...changes }))}
        showRaised
      />
      {save.error ? (
        isPlanLimit(save.error) ? (
          <PlanLimitNotice message={errorText(save.error, "")} />
        ) : (
          <FormAlert>{errorText(save.error, "Não foi possível salvar agora.")}</FormAlert>
        )
      ) : null}
      <div className="flex gap-2">
        <Button type="button" variant="outline" disabled={save.isPending} onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" className="flex-1" loading={save.isPending}>
          Salvar
        </Button>
      </div>
    </form>
  );
}

type Run = (
  action: () => Promise<OrganizerEvent>,
  success: string,
  fallback: string,
) => Promise<boolean>;

function ListSection({ event, busy, run }: { event: OrganizerEvent; busy: boolean; run: Run }) {
  const plan = useQuery({ queryKey: ["plan"], queryFn: fetchPlan, staleTime: 30_000 });
  const lists = useQuery({ queryKey: ["lists"], queryFn: fetchLists, staleTime: 30_000 });
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState("");
  const own = (lists.data ?? []).filter((list) => list.role === "owner");
  const limit = plan.data?.limits.ownLists ?? null;
  const canCreate = !plan.data || limit === null || plan.data.usage.ownLists < limit;

  async function link(listId: string | null, success: string) {
    if (
      await run(() => linkEventList(event.id, listId), success, "Não foi possível trocar a lista.")
    ) {
      setChoice("");
    }
  }

  return (
    <section aria-labelledby="event-list-title" className={SECTION}>
      <h2 id="event-list-title" className="text-lg font-semibold">
        Lista de presentes
      </h2>
      {event.list ? (
        <div className="mt-2">
          <p className="text-sm">
            <Link
              href={`/list/${encodeURIComponent(event.list.id)}`}
              className="font-semibold text-accent underline-offset-4 hover:underline"
              data-testid="event-linked-list"
            >
              {event.list.name}
            </Link>{" "}
            <span className="text-muted">
              · {event.list.itemCount === 1 ? "1 item" : `${event.list.itemCount} itens`}
            </span>
          </p>
          <p className="mt-1 text-sm text-muted">
            Os convidados veem os itens ainda não comprados e reservam pela página do evento.
          </p>
          {event.writable ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-2"
              disabled={busy}
              onClick={() => void link(null, "Lista desvinculada.")}
            >
              Desvincular
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="mt-1 text-sm text-muted">Nenhuma lista vinculada.</p>
      )}
      {event.writable ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="sm:flex-1">
            <label htmlFor="event-list-choice" className="mb-1.5 block text-sm font-semibold">
              {event.list ? "Trocar por outra lista" : "Usar uma lista minha"}
            </label>
            <Select
              id="event-list-choice"
              value={choice}
              onChange={(changed) => setChoice(changed.target.value)}
            >
              <option value="">Escolha</option>
              {own
                .filter((list) => list.id !== event.list?.id)
                .map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name}
                  </option>
                ))}
            </Select>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={busy || !choice}
            onClick={() => void link(choice, "Lista vinculada.")}
          >
            Vincular
          </Button>
        </div>
      ) : null}
      {event.writable && !event.list ? (
        canCreate ? (
          <Button
            type="button"
            variant="outline"
            className="mt-3"
            disabled={busy}
            onClick={async () => {
              if (
                await run(
                  () => newEventList(event.id),
                  "Lista criada. Adicione os itens nela.",
                  "Não foi possível criar a lista.",
                )
              ) {
                void queryClient.invalidateQueries({ queryKey: ["lists"] });
                void queryClient.invalidateQueries({ queryKey: ["plan"] });
              }
            }}
          >
            Criar uma lista nova
          </Button>
        ) : (
          <p className="mt-3 text-sm text-muted" data-testid="event-list-limit">
            No plano grátis você já tem {limit} listas. Use uma delas ou conheça o Wishly Plus.
          </p>
        )
      ) : null}
    </section>
  );
}

function GuestsSection({ event, busy, run }: { event: OrganizerEvent; busy: boolean; run: Run }) {
  const { going, maybe, notGoing } = event.counts;
  return (
    <section aria-labelledby="event-guests" className={SECTION}>
      <h2 id="event-guests" className="text-lg font-semibold">
        Respostas
      </h2>
      <p className="mt-1 text-sm text-muted" data-testid="event-counts">
        {going} {going === 1 ? "vai" : "vão"} · {maybe} talvez · {notGoing} não{" "}
        {notGoing === 1 ? "vai" : "vão"}
      </p>
      {event.guests.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Ninguém respondeu ainda.</p>
      ) : (
        <ul aria-label="Quem respondeu" className="mt-3 flex flex-col gap-2">
          {event.guests.map((guest) => (
            <li key={guest.id} className="rounded-xl bg-surface p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold break-words">{guest.name}</p>
                <span className="rounded-full bg-chip px-2 py-0.5 text-xs font-bold">
                  {answerLabel(guest.answer)}
                </span>
              </div>
              {guest.message ? (
                <p className="mt-1 text-sm break-words whitespace-pre-line">“{guest.message}”</p>
              ) : null}
              <div className="mt-1 flex flex-wrap gap-1">
                {guest.message ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => removeGuestMessage(event.id, guest.id),
                        "Recado apagado.",
                        "Não foi possível apagar o recado.",
                      )
                    }
                  >
                    Apagar recado
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () => removeGuest(event.id, guest.id),
                      `${guest.name} saiu da lista de respostas.`,
                      "Não foi possível remover agora.",
                    )
                  }
                >
                  Remover
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Pays the event pass on Stripe's page (card or Pix), which publishes the event and keeps it editable. */
function PassCheckout({
  eventId,
  label,
  explain,
}: {
  eventId: string;
  label: string;
  explain: string;
}) {
  const offers = useQuery({
    queryKey: ["billing-offers"],
    queryFn: fetchOffers,
    staleTime: 5 * 60_000,
  });
  const [method, setMethod] = useState<PaymentMethod>(DEFAULT_METHOD);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offer = offers.data?.offers.find((entry) => entry.kind === PASS_PRICES.event.kind);

  async function buy() {
    setBusy(true);
    setError(null);
    try {
      window.location.assign(await startCheckout(PASS_PRICES.event.kind, eventId, method));
    } catch (reason) {
      setError(errorText(reason, "Não foi possível abrir o pagamento agora."));
      setBusy(false);
    }
  }

  return (
    <div className="mt-4" data-testid="event-pass-offer">
      <p className="text-sm leading-[1.5] text-muted">{explain}</p>
      {offer ? (
        <>
          <PaymentMethodChoice
            legend="Como pagar"
            value={method}
            onChange={(next) => {
              setMethod(next);
              setError(null);
            }}
            hints={PASS_METHOD_HINTS}
            disabled={busy}
            className="mt-3"
          />
          <Button type="button" className="mt-3" loading={busy} onClick={() => void buy()}>
            <Ticket />
            {label} · {formatCents(offer.priceCents)}
          </Button>
        </>
      ) : offers.isPending ? null : (
        <p className="mt-3 text-sm text-muted">O pagamento do passe ainda não está disponível.</p>
      )}
      <p className="mt-3 text-sm">
        <Link href="/plano" className="font-bold text-accent underline-offset-4 hover:underline">
          Ver o Wishly Plus
        </Link>
      </p>
      {error ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
