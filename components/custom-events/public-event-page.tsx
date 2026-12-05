"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Gift, MapPin, MessageSquareText, Users } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { GoalBar } from "@/components/custom-events/goal-bar";
import { PixCard } from "@/components/custom-events/pix-card";
import { textareaClass } from "@/components/custom-events/event-fields";
import { EventTypeIcon } from "@/components/events/event-icons";
import { ItemTitle } from "@/components/lists/item-title";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { LoadError } from "@/components/ui/load-error";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import {
  ANSWERS,
  answerLabel,
  babySexLabel,
  eventKindLabel,
  KIND_INFO,
  MAX_GUEST_NAME,
  MAX_MESSAGE,
  type EventItem,
  type GuestAnswer,
  type GuestInfo,
  type PublicEvent,
} from "@/lib/custom-events";
import {
  answerEvent,
  changeAnswer,
  claimsKey,
  fetchAccountAnswer,
  fetchMyAnswer,
  fetchPublicEvent,
  readGuestToken,
  releaseEventItem,
  removeAnswer,
  removeGuestToken,
  reserveEventItem,
  tieAnswer,
  writeGuestToken,
  type GuestAccess,
} from "@/lib/event-public-client";
import { EVENTS_KEY } from "@/lib/events";
import { formatMoney } from "@/lib/money";
import { readClaims, removeClaim, writeClaim } from "@/lib/public-claims";
import { PublicApiError } from "@/lib/public-client-api";
import { formatEventDate, formatLongDate } from "@/lib/secret-santa";

const SECTION = "mt-5 rounded-2xl bg-cream p-5";

function errorText(reason: unknown, fallback: string): string {
  return reason instanceof PublicApiError ? reason.message : fallback;
}

/** Brand header and page frame, shared with the loading fallback. */
export function EventShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="bg-brand pt-[env(safe-area-inset-top)] ps-[max(1.25rem,env(safe-area-inset-left))] pe-[max(1.25rem,env(safe-area-inset-right))]">
        <div className="mx-auto flex h-14 w-full max-w-[640px] items-center">
          <span className="font-display text-[28px] leading-none font-semibold text-brand-cream italic">
            Wishly
          </span>
        </div>
      </header>
      <main className="flex-1 px-5 py-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto w-full max-w-[640px]">{children}</div>
      </main>
    </div>
  );
}

export function eventPageKey(slug: string) {
  return ["event-page", slug] as const;
}

function guestKey(slug: string, access: GuestAccess) {
  return ["event-guest", slug, access.kind === "token" ? access.token : "account"] as const;
}

/**
 * The page of a custom event anyone with the link opens. No account needed: a guest's answer is
 * kept by a personal token in this browser, or on the Wishly account when they choose so.
 */
export function PublicEventPage({ slug, signedIn }: { slug: string; signedIn: boolean }) {
  const [claims, setClaims] = useState<Record<string, string>>({});
  const [access, setAccess] = useState<GuestAccess | null | undefined>(undefined);
  const queryClient = useQueryClient();
  // localStorage exists only in the browser, so what it holds is read once the page is there.
  const start = useRef((stored: Record<string, string>, value: GuestAccess | null) => {
    setClaims(stored);
    setAccess(value);
  });

  useEffect(() => {
    let live = true;
    const stored = readClaims(window.localStorage, claimsKey(slug));
    const token = readGuestToken(window.localStorage, slug);
    if (token) start.current(stored, { kind: "token", token });
    else if (!signedIn) start.current(stored, null);
    else {
      fetchAccountAnswer(slug).then(
        (found) => {
          if (!live) return;
          if (found) queryClient.setQueryData(guestKey(slug, { kind: "account" }), found);
          start.current(stored, found ? { kind: "account" } : null);
        },
        () => live && start.current(stored, null),
      );
    }
    return () => {
      live = false;
    };
  }, [slug, signedIn, queryClient]);

  const page = useQuery({
    queryKey: [...eventPageKey(slug), claims],
    queryFn: () => fetchPublicEvent(slug, claims),
  });

  if (page.isPending) {
    return (
      <LoadingRegion label="Abrindo o evento">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
      </LoadingRegion>
    );
  }
  if (page.isError) {
    const gone = page.error instanceof PublicApiError && page.error.status === 404;
    return (
      <LoadError
        message={errorText(page.error, "Não foi possível abrir o evento.")}
        onRetry={gone ? undefined : () => void page.refetch()}
      />
    );
  }

  const event = page.data;

  function keepClaim(itemId: string, claim: string | null) {
    if (claim) writeClaim(window.localStorage, claimsKey(slug), itemId, claim);
    else removeClaim(window.localStorage, claimsKey(slug), itemId);
    setClaims(readClaims(window.localStorage, claimsKey(slug)));
  }

  return (
    <>
      <EventHeader event={event} />
      {event.pix ? <PixCard pix={event.pix} className="mt-5" /> : null}
      {access === undefined ? (
        <LoadingRegion label="Abrindo a sua resposta" className={SECTION}>
          <Skeleton className="h-24 w-full" />
        </LoadingRegion>
      ) : (
        <Answer
          slug={slug}
          event={event}
          access={access}
          signedIn={signedIn}
          onAccess={setAccess}
        />
      )}
      {event.list ? (
        <EventList slug={slug} event={event} claims={claims} onClaim={keepClaim} />
      ) : null}
      <Guests event={event} />
      <p className="mt-6 text-center text-xs text-muted">
        Este evento e as respostas serão apagados em {formatLongDate(event.deleteAfter)}.
      </p>
    </>
  );
}

function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2">
      <span className="mt-0.5 shrink-0 text-muted [&_svg]:size-4">{icon}</span>
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

function EventHeader({ event }: { event: PublicEvent }) {
  const d = event.details;
  const info = KIND_INFO[event.kind];
  const lines: string[] = [];
  if (event.kind === "cha_de_bebe") {
    if (d.babyName) lines.push(`Bebê: ${d.babyName}`);
    const sex = babySexLabel(d.babySex);
    if (sex) lines.push(sex);
  }
  if (event.kind === "aniversario" && d.personName) {
    lines.push(
      d.turningAge !== null
        ? `${d.personName} faz ${d.turningAge} anos`
        : `Aniversário de ${d.personName}`,
    );
  }
  if (event.kind === "vaquinha" && d.goalText) lines.push(d.goalText);
  if (event.kind === "ajuda" && d.beneficiary) lines.push(`Para ${d.beneficiary}`);
  if (event.kind === "doacao" && d.cause) lines.push(d.cause);
  return (
    <section aria-labelledby="event-title">
      <p className="flex items-center gap-2 text-sm font-semibold text-muted">
        <EventTypeIcon kind={event.kind} className="size-5" />
        {eventKindLabel(event)}
      </p>
      <h1
        id="event-title"
        className="mt-1 font-display text-[32px] leading-[1.05] font-semibold break-words"
      >
        {event.title}
      </h1>
      {event.organizerName ? (
        <p className="mt-1 text-sm text-muted">Organizado por {event.organizerName}</p>
      ) : null}
      {event.closed ? (
        <p className="mt-3 inline-block rounded-full bg-chip px-3 py-1 text-sm font-semibold">
          {event.kind === "vaquinha" ? "Vaquinha encerrada" : "Respostas encerradas"}
        </p>
      ) : null}
      <div className="mt-4 flex flex-col gap-2 text-[15px]">
        {lines.map((line) => (
          <p key={line} className="font-semibold break-words">
            {line}
          </p>
        ))}
        {event.startsAt ? (
          <Line icon={<CalendarDays />}>
            {info.dateLabel}: {formatEventDate(event.startsAt)}
          </Line>
        ) : null}
        {event.location ? <Line icon={<MapPin />}>{event.location}</Line> : null}
        {event.kind === "doacao" && d.dropOff ? (
          <Line icon={<MapPin />}>Entregar em: {d.dropOff}</Line>
        ) : null}
        {event.kind === "ajuda" && d.reason ? (
          <p className="break-words whitespace-pre-line">{d.reason}</p>
        ) : null}
        {event.description ? (
          <p className="break-words whitespace-pre-line">{event.description}</p>
        ) : null}
      </div>
      {info.hasGoal && d.goalCents ? <GoalBar raised={d.raisedCents} goal={d.goalCents} /> : null}
    </section>
  );
}

function Answer({
  slug,
  event,
  access,
  signedIn,
  onAccess,
}: {
  slug: string;
  event: PublicEvent;
  access: GuestAccess | null;
  signedIn: boolean;
  onAccess: (access: GuestAccess | null) => void;
}) {
  const queryClient = useQueryClient();
  const me = useQuery({
    queryKey: access ? guestKey(slug, access) : ["event-guest", slug, "none"],
    queryFn: () => fetchMyAnswer(slug, access as GuestAccess),
    enabled: access !== null,
    retry: false,
  });
  const forgotten = me.error instanceof PublicApiError && me.error.status === 403;

  useEffect(() => {
    if (forgotten && access?.kind === "token") {
      removeGuestToken(window.localStorage, slug);
      onAccess(null);
    }
  }, [forgotten, access, slug, onAccess]);

  function refreshPage() {
    void queryClient.invalidateQueries({ queryKey: eventPageKey(slug) });
  }

  if (access && me.data) {
    return (
      <MyAnswer
        slug={slug}
        event={event}
        access={access}
        guest={me.data}
        signedIn={signedIn}
        onSaved={(guest, next) => {
          const nextAccess = next ?? access;
          queryClient.setQueryData(guestKey(slug, nextAccess), guest);
          if (next) {
            if (next.kind === "account") removeGuestToken(window.localStorage, slug);
            onAccess(next);
            void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
          }
          refreshPage();
        }}
        onRemoved={() => {
          if (access.kind === "token") removeGuestToken(window.localStorage, slug);
          else void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
          onAccess(null);
          refreshPage();
        }}
      />
    );
  }
  if (access && me.isPending) {
    return (
      <LoadingRegion label="Abrindo a sua resposta" className={SECTION}>
        <Skeleton className="h-24 w-full" />
      </LoadingRegion>
    );
  }
  return (
    <NewAnswer
      slug={slug}
      event={event}
      signedIn={signedIn}
      onAnswered={(token, guest) => {
        const next: GuestAccess = token ? { kind: "token", token } : { kind: "account" };
        if (token) writeGuestToken(window.localStorage, slug, token);
        else void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
        queryClient.setQueryData(guestKey(slug, next), guest);
        onAccess(next);
        refreshPage();
      }}
    />
  );
}

function AnswerChoice({
  value,
  onChange,
  disabled,
}: {
  value: GuestAnswer;
  onChange: (answer: GuestAnswer) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1.5 text-sm font-semibold">Você vai?</legend>
      <div className="grid grid-cols-3 gap-2">
        {ANSWERS.map((option) => (
          <label key={option.id} className="cursor-pointer">
            <input
              type="radio"
              name="event-answer"
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              className="peer sr-only"
            />
            <span className="flex h-12 items-center justify-center rounded-lg border border-control bg-surface px-2 text-[15px] transition-colors hover:bg-paper peer-checked:border-accent peer-checked:bg-chip peer-checked:font-semibold peer-focus-visible:ring-[1.4px] peer-focus-visible:ring-accent">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function NewAnswer({
  slug,
  event,
  signedIn,
  onAnswered,
}: {
  slug: string;
  event: PublicEvent;
  signedIn: boolean;
  onAnswered: (token: string | null, guest: GuestInfo) => void;
}) {
  const [name, setName] = useState("");
  const [answer, setAnswer] = useState<GuestAnswer>("going");
  const [message, setMessage] = useState("");
  const [onAccount, setOnAccount] = useState(signedIn);
  const [error, setError] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: () =>
      answerEvent(
        slug,
        { name: name.trim(), answer, message: message.trim() || null },
        signedIn && onAccount,
      ),
    onSuccess: (claim) => onAnswered(claim.token, claim.guest),
  });

  if (event.closed) {
    return (
      <section aria-labelledby="event-answer" className={SECTION}>
        <h2 id="event-answer" className="text-lg font-semibold">
          Sua resposta
        </h2>
        <p className="mt-1 text-sm text-muted">Quem organiza encerrou as respostas deste evento.</p>
      </section>
    );
  }

  function submit(submitted: FormEvent) {
    submitted.preventDefault();
    if (!name.trim()) {
      setError("Informe o seu nome.");
      return;
    }
    setError(null);
    send.mutate();
  }

  return (
    <section aria-labelledby="event-answer" className={SECTION}>
      <h2 id="event-answer" className="text-lg font-semibold">
        Confirme a presença
      </h2>
      <p className="mt-1 text-sm text-muted">Não precisa de conta: só o seu nome.</p>
      <form className="mt-4 flex flex-col gap-4" onSubmit={submit} noValidate>
        <Field id="guest-name" label="Seu nome" error={error}>
          {(control) => (
            <Input
              {...control}
              value={name}
              maxLength={MAX_GUEST_NAME}
              autoComplete="name"
              onChange={(changed) => setName(changed.target.value)}
            />
          )}
        </Field>
        <AnswerChoice value={answer} onChange={setAnswer} />
        <Field id="guest-message" label="Recado" optional>
          {(control) => (
            <textarea
              {...control}
              className={textareaClass}
              value={message}
              maxLength={MAX_MESSAGE}
              placeholder="Uma mensagem para quem organiza"
              onChange={(changed) => setMessage(changed.target.value)}
            />
          )}
        </Field>
        {signedIn ? (
          <Checkbox
            id="guest-on-account"
            checked={onAccount}
            onChange={(changed) => setOnAccount(changed.target.checked)}
          >
            Guardar na minha conta Wishly
          </Checkbox>
        ) : null}
        {send.error ? (
          <FormAlert>{errorText(send.error, "Não foi possível enviar a resposta.")}</FormAlert>
        ) : null}
        <Button type="submit" loading={send.isPending}>
          Enviar resposta
        </Button>
      </form>
    </section>
  );
}

function MyAnswer({
  slug,
  event,
  access,
  guest,
  signedIn,
  onSaved,
  onRemoved,
}: {
  slug: string;
  event: PublicEvent;
  access: GuestAccess;
  guest: GuestInfo;
  signedIn: boolean;
  onSaved: (guest: GuestInfo, access?: GuestAccess) => void;
  onRemoved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [answer, setAnswer] = useState<GuestAnswer>(guest.answer);
  const [message, setMessage] = useState(guest.message ?? "");
  const [notice, setNotice] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => changeAnswer(slug, access, { answer, message: message.trim() || null }),
    onSuccess: (saved) => {
      setEditing(false);
      setNotice("Resposta salva.");
      onSaved(saved);
    },
  });
  const tie = useMutation({
    mutationFn: () => tieAnswer(slug, access.kind === "token" ? access.token : ""),
    onSuccess: (saved) => {
      setNotice("Sua resposta agora está na sua conta Wishly.");
      onSaved(saved, { kind: "account" });
    },
  });
  const remove = useMutation({
    mutationFn: () => removeAnswer(slug, access),
    onSuccess: onRemoved,
  });
  const error = save.error ?? tie.error ?? remove.error;

  return (
    <section aria-labelledby="event-answer" className={SECTION} data-testid="event-my-answer">
      <h2 id="event-answer" className="text-lg font-semibold">
        Sua resposta
      </h2>
      {notice ? (
        <FormAlert kind="success" className="mt-3">
          {notice}
        </FormAlert>
      ) : null}
      {editing ? (
        <form
          className="mt-4 flex flex-col gap-4"
          onSubmit={(submitted) => {
            submitted.preventDefault();
            save.mutate();
          }}
          noValidate
        >
          <AnswerChoice value={answer} onChange={setAnswer} />
          <Field id="guest-message" label="Recado" optional>
            {(control) => (
              <textarea
                {...control}
                className={textareaClass}
                value={message}
                maxLength={MAX_MESSAGE}
                onChange={(changed) => setMessage(changed.target.value)}
              />
            )}
          </Field>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={() => setEditing(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" loading={save.isPending}>
              Salvar
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="mt-2">
            <span className="font-semibold">{guest.name}</span> ·{" "}
            <span data-testid="event-my-answer-value">{answerLabel(guest.answer)}</span>
          </p>
          {guest.message ? (
            <p className="mt-1 text-sm break-words whitespace-pre-line">“{guest.message}”</p>
          ) : null}
          <p className="mt-1 text-sm text-muted">
            {guest.viaAccount ? "Guardada na sua conta Wishly." : "Guardada só neste navegador."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!event.closed ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setNotice(null);
                  setAnswer(guest.answer);
                  setMessage(guest.message ?? "");
                  setEditing(true);
                }}
              >
                Mudar resposta
              </Button>
            ) : null}
            {signedIn && access.kind === "token" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={tie.isPending}
                onClick={() => tie.mutate()}
              >
                Salvar na minha conta
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              loading={remove.isPending}
              onClick={() => remove.mutate()}
            >
              Apagar minha resposta
            </Button>
          </div>
        </>
      )}
      {error ? (
        <FormAlert className="mt-3">
          {errorText(error, "Não foi possível concluir agora.")}
        </FormAlert>
      ) : null}
    </section>
  );
}

function EventList({
  slug,
  event,
  claims,
  onClaim,
}: {
  slug: string;
  event: PublicEvent;
  claims: Record<string, string>;
  onClaim: (itemId: string, claim: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const list = event.list;
  if (!list) return null;

  async function toggle(item: EventItem) {
    setBusy(item.id);
    setError(null);
    try {
      if (item.mine && claims[item.id]) {
        await releaseEventItem(slug, item.id, claims[item.id]);
        onClaim(item.id, null);
      } else {
        onClaim(item.id, await reserveEventItem(slug, item.id, null));
      }
    } catch (reason) {
      setError(errorText(reason, "Não foi possível concluir agora."));
      void queryClient.invalidateQueries({ queryKey: eventPageKey(slug) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="event-gifts" className={SECTION}>
      <h2 id="event-gifts" className="flex items-center gap-2 text-lg font-semibold">
        <Gift aria-hidden className="size-5" />
        {list.name}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {list.reservationsEnabled
          ? "Reserve o que você vai dar, para ninguém repetir. Ninguém vê o seu nome."
          : "Veja o que está na lista."}
      </p>
      {error ? <FormAlert className="mt-3">{error}</FormAlert> : null}
      {list.items.length === 0 ? (
        <p className="mt-3 text-sm text-muted">A lista ainda está vazia.</p>
      ) : (
        <ul aria-label="Itens da lista" className="mt-4 flex flex-col gap-2">
          {list.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-xl bg-surface p-3">
              {item.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- a small photo from our own proxy
                <img
                  src={item.image}
                  alt=""
                  width={56}
                  height={56}
                  loading="lazy"
                  className="size-14 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span
                  aria-hidden
                  className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-paper"
                >
                  <Gift className="size-5 text-muted" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  <ItemTitle name={item.name} href={item.href} itemId={item.id} source="public" />
                </p>
                <p className="text-sm text-muted">
                  {item.price !== null ? formatMoney(item.price, item.currency) : null}
                  {item.quantity && item.quantity > 1 ? ` · ${item.quantity} unidades` : null}
                </p>
                {item.reserved ? (
                  <p className="text-sm font-semibold text-forest">
                    {item.mine ? "Você reservou" : "Já reservado"}
                  </p>
                ) : null}
              </div>
              {list.reservationsEnabled && (!item.reserved || item.mine) ? (
                <Button
                  type="button"
                  variant={item.mine ? "ghost" : "outline"}
                  size="sm"
                  loading={busy === item.id}
                  disabled={busy !== null && busy !== item.id}
                  onClick={() => void toggle(item)}
                >
                  {item.mine ? "Desfazer" : "Reservar"}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Guests({ event }: { event: PublicEvent }) {
  return (
    <>
      {event.guests ? (
        <section aria-labelledby="event-who" className={SECTION}>
          <h2 id="event-who" className="flex items-center gap-2 text-lg font-semibold">
            <Users aria-hidden className="size-5" />
            Quem vai
          </h2>
          {event.counts ? (
            <p className="mt-1 text-sm text-muted">
              {event.counts.going} {event.counts.going === 1 ? "confirmado" : "confirmados"} ·{" "}
              {event.counts.maybe} talvez
            </p>
          ) : null}
          {event.guests.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Ninguém confirmou ainda.</p>
          ) : (
            <ul aria-label="Quem vai" className="mt-3 flex flex-wrap gap-2">
              {event.guests.map((guest) => (
                <li key={guest.name} className="rounded-full bg-surface px-3 py-1 text-sm">
                  {guest.name}
                  {guest.answer === "maybe" ? <span className="text-muted"> (talvez)</span> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
      {event.messages ? (
        <section aria-labelledby="event-messages" className={SECTION}>
          <h2 id="event-messages" className="flex items-center gap-2 text-lg font-semibold">
            <MessageSquareText aria-hidden className="size-5" />
            Recados
          </h2>
          {event.messages.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nenhum recado ainda.</p>
          ) : (
            <ul aria-label="Recados" className="mt-3 flex flex-col gap-2">
              {event.messages.map((entry) => (
                <li key={`${entry.name}-${entry.at}`} className="rounded-xl bg-surface p-3">
                  <p className="text-sm break-words whitespace-pre-line">“{entry.message}”</p>
                  <p className="mt-1 text-xs text-muted">{entry.name}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </>
  );
}
