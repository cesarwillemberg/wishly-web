import { Ticket } from "lucide-react";

import { Container, CtaLink, SectionHeading } from "@/components/landing/parts";
import { PlanCard } from "@/components/plans/plan-card";
import { LANDING_LINKS, PLANS_COPY, landingPasses, landingPlans } from "@/lib/landing";

/**
 * Free plan, Wishly Plus and the one-off passes. Prices are the fixed ones from lib/plans.ts: a
 * visitor has no session, so the live offers from Stripe are only read on /plano after signing up.
 */
export function LandingPlans() {
  const [free, plus] = landingPlans();
  return (
    <section aria-labelledby="planos" className="scroll-mt-20 py-20 sm:py-24">
      <Container>
        <SectionHeading id="planos" eyebrow="Planos" title={PLANS_COPY.title}>
          {PLANS_COPY.text}
        </SectionHeading>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2" data-reveal>
          {free ? (
            <PlanCard
              heading="h3"
              title={free.title}
              price={free.price}
              period={free.period}
              features={free.features}
            >
              <div className="mt-auto pt-6">
                <CtaLink href={LANDING_LINKS.signUp} className="w-full">
                  Criar conta grátis
                </CtaLink>
              </div>
            </PlanCard>
          ) : null}
          {plus ? (
            <PlanCard
              heading="h3"
              title={plus.title}
              price={plus.price}
              period={plus.period}
              note={plus.note}
              features={plus.features}
              highlight
            >
              <div className="mt-auto grid gap-2 pt-6">
                <CtaLink href={LANDING_LINKS.plus} variant="secondary" className="w-full">
                  Assinar o Plus
                </CtaLink>
                <p className="text-sm leading-[1.5] text-muted">
                  Comece grátis e passe para o Plus quando precisar. {PLANS_COPY.plusPayment}
                </p>
              </div>
            </PlanCard>
          ) : null}
        </div>

        <div className="mt-10" data-reveal>
          <h3 className="font-display text-[24px] leading-[1.2] font-semibold">
            {PLANS_COPY.passesTitle}
          </h3>
          <p className="mt-2 leading-[1.5] text-muted">{PLANS_COPY.passesText}</p>
          <ul className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {landingPasses().map((pass) => (
              <li
                key={pass.id}
                data-pass={pass.id}
                className="flex gap-4 rounded-3xl border border-line p-5"
              >
                <span
                  aria-hidden
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-cream"
                >
                  <Ticket className="size-5 text-accent" />
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-baseline gap-x-3 font-semibold">
                    {pass.title}
                    <span className="font-display text-xl">{pass.price}</span>
                  </p>
                  <p className="mt-1 text-[15px] leading-[1.45] text-muted">{pass.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-8 max-w-[70ch] text-sm leading-[1.5] text-muted" data-reveal>
          {PLANS_COPY.guests}
        </p>
      </Container>
    </section>
  );
}
