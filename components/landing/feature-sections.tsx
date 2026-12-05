import { Check } from "lucide-react";
import type { ReactNode } from "react";

import {
  LinkIllustration,
  MembersIllustration,
  PriceIllustration,
  ShareIllustration,
} from "@/components/landing/illustrations";
import { Container, Eyebrow, LANDING_ICONS, SectionHeading } from "@/components/landing/parts";
import { LANDING_FEATURES, SPOTLIGHTS, type Spotlight } from "@/lib/landing";
import { cn } from "@/lib/utils";

const ILLUSTRATIONS: Record<Spotlight["id"], () => ReactNode> = {
  link: LinkIllustration,
  prices: PriceIllustration,
  share: ShareIllustration,
  together: MembersIllustration,
};

/** The main features, one per row with a drawing, and then the smaller ones in a grid. */
export function FeatureSections() {
  return (
    <section aria-labelledby="funcoes" className="scroll-mt-20 border-t border-line py-20 sm:py-24">
      <Container>
        <SectionHeading
          id="funcoes"
          eyebrow="Funções"
          title="Tudo o que uma lista de presentes precisa"
        >
          Do link da loja até o presente certo na mão de quem você gosta.
        </SectionHeading>

        <div className="mt-14 grid grid-cols-1 gap-20 sm:gap-24">
          {SPOTLIGHTS.map((spotlight, index) => {
            const Illustration = ILLUSTRATIONS[spotlight.id];
            return (
              <div
                key={spotlight.id}
                className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-16"
              >
                <div data-reveal className={cn(index % 2 === 1 && "lg:order-2")}>
                  <Eyebrow>{spotlight.eyebrow}</Eyebrow>
                  <h3 className="mt-3 font-display text-[28px] leading-[1.15] font-semibold text-balance sm:text-[32px]">
                    {spotlight.title}
                  </h3>
                  <p className="mt-3 text-lg leading-[1.5] text-muted">{spotlight.text}</p>
                  <ul className="mt-5 grid gap-3">
                    {spotlight.points.map((point) => (
                      <li key={point} className="flex items-start gap-3 leading-[1.45]">
                        <Check aria-hidden className="mt-1 size-4 shrink-0 text-forest" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
                <Illustration />
              </div>
            );
          })}
        </div>

        <h3
          data-reveal
          className="mt-24 font-display text-[28px] leading-[1.15] font-semibold sm:text-[32px]"
        >
          E mais um monte de detalhes
        </h3>
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LANDING_FEATURES.map((feature) => {
            const Icon = LANDING_ICONS[feature.icon];
            return (
              <li
                key={feature.id}
                data-reveal
                data-feature={feature.id}
                className="flex gap-4 rounded-3xl bg-cream p-5"
              >
                <span
                  aria-hidden
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-paper"
                >
                  <Icon className="size-5 text-accent" />
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                    {feature.title}
                    {feature.soon ? (
                      <span className="rounded-full bg-chip px-2 py-0.5 text-xs font-bold text-ink">
                        Em breve
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-[15px] leading-[1.45] text-muted">{feature.text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
