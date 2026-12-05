"use client";

import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Ticket } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

import { PASS_METHOD_HINTS } from "@/components/plans/event-pass";
import { PaymentMethodChoice } from "@/components/plans/payment-method-choice";
import { SANTA_GROUPS_KEY } from "@/components/secret-santa/groups-page";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { LoadError } from "@/components/ui/load-error";
import { Select } from "@/components/ui/select";
import {
  ApiError,
  fetchLists,
  fetchOffers,
  fetchPlan,
  fetchSantaGroups,
  startCheckout,
} from "@/lib/client-api";
import { landingPasses, PLANS_COPY } from "@/lib/landing";
import {
  DEFAULT_METHOD,
  formatCents,
  livePassRows,
  PASS_PRICES,
  passSaleMode,
  passTargets,
  type PassChoice,
  type PassScope,
  type PassTarget,
  type PaymentMethod,
} from "@/lib/plans";

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

const LINK =
  "font-bold text-accent underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none";

const CARD_COPY: Record<
  PassTarget,
  {
    picker: string;
    legend: string;
    button: string;
    empty: string;
    create: { href: string; label: string };
    loadError: string;
  }
> = {
  list: {
    picker: "Lista",
    legend: "Passe de lista: como pagar",
    button: "Liberar lista",
    empty: "Nenhuma lista sua para liberar agora.",
    create: { href: "/listas", label: "Ver suas listas" },
    loadError: "Não foi possível carregar suas listas.",
  },
  santa: {
    picker: "Grupo",
    legend: "Passe de amigo secreto: como pagar",
    button: "Liberar grupo",
    empty: "Nenhum amigo secreto seu para liberar agora.",
    create: { href: "/amigo-secreto/novo", label: "Criar amigo secreto" },
    loadError: "Não foi possível carregar seus grupos.",
  },
};

const KIND_LABEL: Record<PassScope, string> = {
  list: "Passe de lista",
  santa: "Passe de amigo secreto",
  event: "Passe de evento",
};

function untilText(expiresAt: string): string {
  const until = new Date(expiresAt);
  return Number.isNaN(until.getTime()) ? "Liberado" : `Liberado até ${DATE.format(until)}`;
}

/**
 * The passes on /plano: what each one does and its price for everyone, the purchase for a free
 * account once the plans are on (pick the list or group, then card or Pix), and the live passes.
 * Lists and groups are only read when there is something to buy or a pass to name.
 */
export function PassShop() {
  const plan = useQuery({ queryKey: ["plan"], queryFn: fetchPlan, staleTime: 30_000 });
  const offers = useQuery({
    queryKey: ["billing-offers"],
    queryFn: fetchOffers,
    staleTime: 5 * 60_000,
  });
  const mode = passSaleMode(plan.data);
  const needTargets = mode === "buy" || (plan.data?.passes.length ?? 0) > 0;
  const lists = useQuery({
    queryKey: ["lists"],
    queryFn: fetchLists,
    staleTime: 30_000,
    enabled: needTargets,
  });
  const groups = useQuery({
    queryKey: SANTA_GROUPS_KEY,
    queryFn: fetchSantaGroups,
    enabled: needTargets,
  });
  const [busy, setBusy] = useState<PassTarget | null>(null);
  const rows = livePassRows(plan.data, lists.data, groups.data);
  const sources = { list: lists, santa: groups } as const;

  return (
    <section aria-labelledby="passes-title" className="mt-10" data-testid="pass-shop">
      <h2 id="passes-title" className="font-display text-[24px] leading-[1.2] font-semibold">
        {PLANS_COPY.passesTitle}
      </h2>
      <p className="mt-2 max-w-[60ch] leading-[1.5] text-muted">{PLANS_COPY.passesText}</p>
      {mode === "plus" ? (
        <p className="mt-2 text-sm font-semibold text-forest" data-testid="passes-plus">
          O Wishly Plus já tira esses limites de todas as suas listas e grupos.
        </p>
      ) : null}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {landingPasses().map((pass) => {
          const source = sources[pass.id];
          const offer = offers.data?.offers.find(
            (entry) => entry.kind === PASS_PRICES[pass.id].kind,
          );
          return (
            <PassCard
              key={pass.id}
              kind={pass.id}
              title={pass.title}
              text={pass.text}
              price={offer ? formatCents(offer.priceCents) : PASS_PRICES[pass.id].label}
              buying={mode === "buy"}
              choices={source.data ? passTargets(plan.data, pass.id, source.data) : undefined}
              loadFailed={source.isError}
              onRetry={() => void source.refetch()}
              offerReady={Boolean(offer)}
              offersPending={offers.isPending}
              locked={busy !== null}
              busy={busy === pass.id}
              onBusy={(on) => setBusy(on ? pass.id : null)}
            />
          );
        })}
      </div>

      {rows.length > 0 ? (
        <div className="mt-6">
          <h3 className="font-semibold text-ink">Seus passes</h3>
          <ul className="mt-3 grid gap-2" data-testid="live-passes">
            {rows.map((row) => (
              <li
                key={`${row.kind}-${row.targetId}`}
                className="flex items-start gap-3 rounded-2xl bg-cream p-4"
              >
                <BadgeCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-forest" />
                <div className="min-w-0">
                  <p className="font-semibold break-words text-ink">
                    {row.href ? (
                      <Link href={row.href} className={LINK}>
                        {row.name}
                      </Link>
                    ) : (
                      row.name
                    )}
                  </p>
                  <p className="text-sm text-muted">
                    {KIND_LABEL[row.kind]} · {untilText(row.expiresAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function PassCard({
  kind,
  title,
  text,
  price,
  buying,
  choices,
  loadFailed,
  onRetry,
  offerReady,
  offersPending,
  locked,
  busy,
  onBusy,
}: {
  kind: PassTarget;
  title: string;
  text: string;
  price: string;
  /** A free account with the plans on: show the purchase. */
  buying: boolean;
  /** Undefined while the lists or groups load. */
  choices: PassChoice[] | undefined;
  loadFailed: boolean;
  onRetry: () => void;
  /** Stripe sells this pass right now. */
  offerReady: boolean;
  offersPending: boolean;
  /** A checkout is opening somewhere on the page. */
  locked: boolean;
  busy: boolean;
  onBusy: (on: boolean) => void;
}) {
  const id = useId();
  const copy = CARD_COPY[kind];
  const [picked, setPicked] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>(DEFAULT_METHOD);
  const [error, setError] = useState<string | null>(null);
  const selected = choices?.find((choice) => choice.id === picked)?.id ?? choices?.[0]?.id ?? null;

  async function buy() {
    if (!selected) return;
    onBusy(true);
    setError(null);
    try {
      window.location.assign(
        await startCheckout(PASS_PRICES[kind].kind, selected, method, { back: "plano" }),
      );
    } catch (reason) {
      setError(
        reason instanceof ApiError ? reason.message : "Não foi possível abrir o pagamento agora.",
      );
      onBusy(false);
    }
  }

  return (
    <section
      aria-label={title}
      data-pass={kind}
      className="flex flex-col rounded-3xl border border-line p-5"
    >
      <div className="flex gap-4">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-cream">
          <Ticket className="size-5 text-accent" />
        </span>
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-baseline gap-x-3 font-semibold">
            {title}
            <span className="font-display text-xl">{price}</span>
          </h3>
          <p className="mt-1 text-[15px] leading-[1.45] text-muted">{text}</p>
        </div>
      </div>

      {!buying ? null : choices === undefined ? (
        loadFailed ? (
          <LoadError
            className="mt-4 text-sm"
            message={copy.loadError}
            onRetry={onRetry}
            size="sm"
          />
        ) : (
          <p className="mt-4 text-sm text-muted">Carregando…</p>
        )
      ) : choices.length === 0 ? (
        <p className="mt-4 text-sm leading-[1.5] text-muted">
          {copy.empty}{" "}
          <Link href={copy.create.href} className={LINK}>
            {copy.create.label}
          </Link>
        </p>
      ) : (
        <div className="mt-4 grid gap-3">
          <Field id={`${id}-target`} label={copy.picker}>
            {(control) => (
              <Select
                {...control}
                value={selected ?? ""}
                disabled={locked}
                onChange={(event) => {
                  setPicked(event.target.value);
                  setError(null);
                }}
              >
                {choices.map((choice) => (
                  <option key={choice.id} value={choice.id}>
                    {choice.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <PaymentMethodChoice
            legend={copy.legend}
            value={method}
            onChange={(next) => {
              setMethod(next);
              setError(null);
            }}
            hints={PASS_METHOD_HINTS}
            disabled={locked}
          />
          <Button
            type="button"
            variant="outline"
            disabled={!offerReady || locked}
            loading={busy}
            onClick={() => void buy()}
          >
            <Ticket />
            {copy.button} · {price}
          </Button>
          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          {!offerReady && !offersPending ? (
            <p className="text-sm text-muted">O passe abre em breve.</p>
          ) : null}
        </div>
      )}
    </section>
  );
}
