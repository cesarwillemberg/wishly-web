"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { ManageSubscriptionButton } from "@/components/plans/manage-subscription";
import { PlanCard } from "@/components/plans/plan-card";
import { plusUntilText } from "@/components/plans/plan-section";
import { Button } from "@/components/ui/button";
import { ApiError, fetchOffers, fetchPlan, startCheckout } from "@/lib/client-api";
import {
  formatCents,
  PLAN_FEATURES,
  PLUS_PRICES,
  planLabel,
  yearlySavingsPercent,
  type PlusKind,
} from "@/lib/plans";

/** The free plan next to Wishly Plus, with the prices. Subscribing opens in a later step. */
export function PlansPage() {
  const plan = useQuery({ queryKey: ["plan"], queryFn: fetchPlan, staleTime: 30_000 });
  const offers = useQuery({
    queryKey: ["billing-offers"],
    queryFn: fetchOffers,
    staleTime: 5 * 60_000,
  });
  const [busy, setBusy] = useState<PlusKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = plan.data?.plan ?? null;
  const until = plan.data ? plusUntilText(plan.data) : null;
  const available = offers.data?.available ?? false;
  const priceOf = (kind: PlusKind, fallback: string) => {
    const offer = offers.data?.offers.find((entry) => entry.kind === kind);
    return offer ? formatCents(offer.priceCents) : fallback;
  };
  const monthly = priceOf("plus_monthly", PLUS_PRICES.monthly.label);
  const yearly = priceOf("plus_yearly", PLUS_PRICES.yearly.label);

  async function subscribe(kind: PlusKind) {
    setBusy(kind);
    setError(null);
    try {
      window.location.assign(await startCheckout(kind));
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
          {current === "plus" ? (
            plan.data?.plusStatus ? (
              <ManageSubscriptionButton className="mt-5" />
            ) : null
          ) : (
            <div className="mt-5 grid gap-2">
              <Button
                type="button"
                disabled={!available || busy !== null}
                loading={busy === "plus_monthly"}
                onClick={() => void subscribe("plus_monthly")}
              >
                Assinar por mês · {monthly}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!available || busy !== null}
                loading={busy === "plus_yearly"}
                onClick={() => void subscribe("plus_yearly")}
              >
                Assinar por ano · {yearly}
              </Button>
              {error ? (
                <p className="text-sm text-danger" role="alert">
                  {error}
                </p>
              ) : null}
              <p className="text-sm leading-[1.5] text-muted">
                {available
                  ? "O pagamento é feito por cartão, na página segura da Stripe. Cancele quando quiser; em até 7 dias da compra você recebe o valor de volta."
                  : offers.isPending
                    ? "\u00a0"
                    : "A assinatura abre em breve."}
              </p>
            </div>
          )}
        </PlanCard>
      </div>
      <p className="mt-6 text-sm leading-[1.5] text-muted">
        Quem só abre o link de uma lista, reserva um presente ou entra num amigo secreto pelo link
        não precisa de conta nem de plano.
      </p>
    </section>
  );
}
