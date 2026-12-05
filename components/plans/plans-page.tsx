"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { ManageSubscriptionButton } from "@/components/plans/manage-subscription";
import { PassShop } from "@/components/plans/pass-shop";
import { PaymentMethodChoice } from "@/components/plans/payment-method-choice";
import { PixYearNotice } from "@/components/plans/pix-year-notice";
import { PlanCard } from "@/components/plans/plan-card";
import { plusUntilText } from "@/components/plans/plan-section";
import { Button } from "@/components/ui/button";
import { ApiError, fetchOffers, fetchPlan, startCheckout } from "@/lib/client-api";
import {
  canManageSubscription,
  DEFAULT_METHOD,
  formatCents,
  isPixYear,
  methodsFor,
  PLAN_FEATURES,
  PLUS_PRICES,
  planLabel,
  yearlySavingsPercent,
  type PaymentMethod,
  type PlusKind,
} from "@/lib/plans";

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

const YEARLY_HINTS: Record<PaymentMethod, string> = {
  card: "Renova sozinho a cada ano. Cancele quando quiser.",
  pix: "Um pagamento para 12 meses, sem renovação automática.",
};

type Busy = { kind: PlusKind; method: PaymentMethod };

/** The free plan next to Wishly Plus, with the prices and the checkout buttons. */
export function PlansPage() {
  const plan = useQuery({ queryKey: ["plan"], queryFn: fetchPlan, staleTime: 30_000 });
  const offers = useQuery({
    queryKey: ["billing-offers"],
    queryFn: fetchOffers,
    staleTime: 5 * 60_000,
  });
  const [busy, setBusy] = useState<Busy | null>(null);
  const [yearlyMethod, setYearlyMethod] = useState<PaymentMethod>(DEFAULT_METHOD);
  const [error, setError] = useState<string | null>(null);
  const current = plan.data?.plan ?? null;
  const until = plan.data ? plusUntilText(plan.data) : null;
  const pixYear = isPixYear(plan.data);
  const pixEnd = pixYear && plan.data?.plusUntil ? new Date(plan.data.plusUntil) : null;
  const pixEndText = pixEnd && !Number.isNaN(pixEnd.getTime()) ? DATE.format(pixEnd) : null;
  const available = offers.data?.available ?? false;
  const priceOf = (kind: PlusKind, fallback: string) => {
    const offer = offers.data?.offers.find((entry) => entry.kind === kind);
    return offer ? formatCents(offer.priceCents) : fallback;
  };
  const monthly = priceOf("plus_monthly", PLUS_PRICES.monthly.label);
  const yearly = priceOf("plus_yearly", PLUS_PRICES.yearly.label);
  const yearlyMethods = methodsFor("plus_yearly");
  const yearlyLabel =
    yearlyMethod === "pix"
      ? pixYear
        ? `Pagar mais 1 ano por Pix · ${yearly}`
        : `Pagar 1 ano por Pix · ${yearly}`
      : `Assinar por ano · ${yearly}`;
  const isBusy = (kind: PlusKind, method: PaymentMethod) =>
    busy?.kind === kind && busy.method === method;

  async function subscribe(kind: PlusKind, method: PaymentMethod) {
    setBusy({ kind, method });
    setError(null);
    try {
      window.location.assign(await startCheckout(kind, null, method));
    } catch (reason) {
      setError(
        reason instanceof ApiError ? reason.message : "Não foi possível abrir o pagamento agora.",
      );
      setBusy(null);
    }
  }

  return (
    <section className="mx-auto w-full max-w-[880px] pb-8">
      <Link href="/configuracoes" className="text-sm font-semibold text-muted">
        Configurações
      </Link>
      <h1 className="mt-3 font-display text-[32px] leading-[1.05] font-semibold">Planos</h1>
      <p className="mt-2 max-w-[60ch] leading-[1.5] text-muted">
        O plano grátis cobre uma lista para você e outra para dividir. O Wishly Plus tira os limites
        para quem organiza presentes o ano todo.
      </p>
      {current ? (
        <p className="mt-3 text-sm font-semibold text-ink" data-testid="current-plan">
          Seu plano: {planLabel(current)}
          {until ? <span className="font-normal text-muted"> · {until}</span> : null}
        </p>
      ) : null}
      <PixYearNotice info={plan.data} showLink={false} />

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <PlanCard
          title="Grátis"
          price="R$ 0"
          period="para sempre"
          current={current === "free"}
          features={PLAN_FEATURES.map((feature) => `${feature.label}: ${feature.free}`)}
        />
        <PlanCard
          title="Wishly Plus"
          price={monthly}
          period={PLUS_PRICES.monthly.period}
          note={`ou ${yearly} ${PLUS_PRICES.yearly.period} (economia de ${yearlySavingsPercent()}%)`}
          current={current === "plus"}
          highlight
          features={PLAN_FEATURES.map((feature) => `${feature.label}: ${feature.plus}`)}
        >
          {current === "plus" && !pixYear ? (
            canManageSubscription(plan.data) ? (
              <ManageSubscriptionButton className="mt-5" />
            ) : null
          ) : (
            <div className="mt-5 grid gap-2">
              <Button
                type="button"
                disabled={!available || busy !== null}
                loading={isBusy("plus_monthly", "card")}
                onClick={() => void subscribe("plus_monthly", "card")}
              >
                Assinar por mês · {monthly}
              </Button>
              {yearlyMethods.length > 1 ? (
                <PaymentMethodChoice
                  className="mt-2"
                  legend="Plano anual: como pagar"
                  value={yearlyMethod}
                  onChange={setYearlyMethod}
                  hints={YEARLY_HINTS}
                  disabled={!available || busy !== null}
                />
              ) : null}
              <Button
                type="button"
                variant="outline"
                disabled={!available || busy !== null}
                loading={isBusy("plus_yearly", yearlyMethod)}
                onClick={() => void subscribe("plus_yearly", yearlyMethod)}
              >
                {yearlyLabel}
              </Button>
              {error ? (
                <p className="text-sm text-danger" role="alert">
                  {error}
                </p>
              ) : null}
              <p className="text-sm leading-[1.5] text-muted">
                {available
                  ? "O pagamento é feito na página segura da Stripe. No cartão, a assinatura renova sozinha e você cancela quando quiser. No Pix, o plano anual vale 12 meses e não renova sozinho. Em até 7 dias da compra você recebe o valor de volta."
                  : offers.isPending
                    ? "\u00a0"
                    : "A assinatura abre em breve."}
              </p>
              {available && pixEndText ? (
                <p className="text-sm leading-[1.5] text-muted" data-testid="pix-year-first-charge">
                  Se assinar no cartão agora, a primeira cobrança só acontece em {pixEndText},
                  quando o ano pago por Pix terminar.
                </p>
              ) : null}
            </div>
          )}
        </PlanCard>
      </div>
      <PassShop />
      <p className="mt-6 text-sm leading-[1.5] text-muted">
        Quem só abre o link de uma lista, reserva um presente ou entra num amigo secreto pelo link
        não precisa de conta nem de plano.
      </p>
    </section>
  );
}
