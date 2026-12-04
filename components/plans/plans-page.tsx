"use client";

import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { plusUntilText } from "@/components/plans/plan-section";
import { Button } from "@/components/ui/button";
import { fetchPlan } from "@/lib/client-api";
import { PLAN_FEATURES, PLUS_PRICES, planLabel, yearlySavingsPercent } from "@/lib/plans";
import { cn } from "@/lib/utils";

/** The free plan next to Wishly Plus, with the prices. Subscribing opens in a later step. */
export function PlansPage() {
  const plan = useQuery({ queryKey: ["plan"], queryFn: fetchPlan, staleTime: 30_000 });
  const current = plan.data?.plan ?? null;
  const until = plan.data ? plusUntilText(plan.data) : null;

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
          price={PLUS_PRICES.monthly.label}
          period={PLUS_PRICES.monthly.period}
          note={`ou ${PLUS_PRICES.yearly.label} ${PLUS_PRICES.yearly.period} (economia de ${yearlySavingsPercent()}%)`}
          current={current === "plus"}
          highlight
          features={PLAN_FEATURES.map((feature) => `${feature.label}: ${feature.plus}`)}
        >
          {current === "plus" ? null : (
            <div className="mt-5 grid gap-2">
              <Button type="button" disabled>
                Assinar por mês
              </Button>
              <Button type="button" variant="outline" disabled>
                Assinar por ano
              </Button>
              <p className="text-sm text-muted">A assinatura abre em breve.</p>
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

function PlanCard({
  title,
  price,
  period,
  note,
  features,
  current,
  highlight = false,
  children,
}: {
  title: string;
  price: string;
  period: string;
  note?: string;
  features: string[];
  current: boolean;
  highlight?: boolean;
  children?: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "flex flex-col rounded-3xl bg-cream p-5 sm:p-6",
        highlight && "ring-[1.4px] ring-accent",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">{title}</h2>
        {current ? (
          <span className="rounded-full bg-chip px-2 py-1 text-xs font-bold text-ink">
            Seu plano
          </span>
        ) : null}
      </div>
      <p className="mt-3">
        <span className="font-display text-[32px] leading-none font-semibold">{price}</span>{" "}
        <span className="text-muted">{period}</span>
      </p>
      {note ? <p className="mt-1 text-sm text-muted">{note}</p> : null}
      <ul className="mt-4 grid gap-2">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-[15px] leading-[1.4]">
            <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-forest" />
            {feature}
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}
