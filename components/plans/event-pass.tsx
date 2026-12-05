"use client";

import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Ticket } from "lucide-react";
import { useState } from "react";

import { PaymentMethodChoice } from "@/components/plans/payment-method-choice";
import { Button } from "@/components/ui/button";
import { ApiError, fetchOffers, fetchPlan, startCheckout } from "@/lib/client-api";
import {
  DEFAULT_METHOD,
  formatCents,
  offerPass,
  PASS_PRICES,
  passFor,
  type PassTarget,
  type PaymentMethod,
} from "@/lib/plans";
import { cn } from "@/lib/utils";

/** The hint under "Pix" wherever a pass is bought. */
export const PASS_METHOD_HINTS: Partial<Record<PaymentMethod, string>> = {
  pix: "O código Pix vale por 1 hora.",
};

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

const COPY: Record<PassTarget, { button: string; explain: string }> = {
  list: {
    button: "Liberar este evento",
    explain:
      "Um pagamento único tira esta lista dos limites do plano grátis por 12 meses: compartilhe com quem quiser e ela nunca fica só para leitura.",
  },
  santa: {
    button: "Liberar este grupo",
    explain:
      "Um pagamento único tira este amigo secreto dos limites do plano grátis até ele ser apagado: até 100 pessoas, e ele não ocupa a sua vaga de grupo.",
  },
};

/**
 * The event pass of one list or one secret Santa group: the badge while it lasts, or the offer to
 * a free account once the plans are on. Renders nothing otherwise (Plus, plans off, nothing for sale).
 */
export function EventPass({
  kind,
  targetId,
  className,
}: {
  kind: PassTarget;
  targetId: string;
  className?: string;
}) {
  const plan = useQuery({ queryKey: ["plan"], queryFn: fetchPlan, staleTime: 30_000 });
  const offers = useQuery({
    queryKey: ["billing-offers"],
    queryFn: fetchOffers,
    staleTime: 5 * 60_000,
    enabled: offerPass(plan.data, kind, targetId),
  });
  const [method, setMethod] = useState<PaymentMethod>(DEFAULT_METHOD);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const live = passFor(plan.data, kind, targetId);

  if (live) {
    const until = new Date(live.expiresAt);
    return (
      <p
        className={cn("flex items-center gap-2 text-sm font-semibold text-forest", className)}
        data-testid="event-pass"
      >
        <BadgeCheck aria-hidden className="size-4 shrink-0" />
        {Number.isNaN(until.getTime())
          ? "Evento liberado"
          : `Evento liberado até ${DATE.format(until)}`}
      </p>
    );
  }

  const price = PASS_PRICES[kind];
  const offer = offers.data?.offers.find((entry) => entry.kind === price.kind);
  if (!offerPass(plan.data, kind, targetId) || !offer) return null;

  async function buy() {
    setBusy(true);
    setError(null);
    try {
      window.location.assign(await startCheckout(price.kind, targetId, method));
    } catch (reason) {
      setError(
        reason instanceof ApiError ? reason.message : "Não foi possível abrir o pagamento agora.",
      );
      setBusy(false);
    }
  }

  return (
    <div className={cn("rounded-2xl bg-cream p-4", className)} data-testid="event-pass-offer">
      <p className="text-sm leading-[1.5] text-muted">{COPY[kind].explain}</p>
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
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3"
        loading={busy}
        onClick={() => void buy()}
      >
        <Ticket />
        {COPY[kind].button} · {formatCents(offer.priceCents)}
      </Button>
      {error ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
