import { Check } from "lucide-react";

import { Container, CtaLink, Eyebrow } from "@/components/landing/parts";
import { SamplePreview } from "@/components/sample-preview";
import { HERO, LANDING_LINKS } from "@/lib/landing";

/** First screen: what Wishly is, the two actions and the sample list from the sign-in page. */
export function LandingHero() {
  return (
    <section aria-labelledby="landing-title" className="bg-brand text-brand-cream">
      <Container className="grid grid-cols-1 items-center gap-12 pt-12 pb-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16 lg:pt-20 lg:pb-24">
        <div>
          <Eyebrow onDark>{HERO.eyebrow}</Eyebrow>
          <h1
            id="landing-title"
            className="mt-4 font-display text-[44px] leading-[1.02] font-semibold text-balance sm:text-[56px] lg:text-[64px]"
          >
            {HERO.title}
          </h1>
          <p className="mt-5 max-w-[56ch] text-lg leading-[1.5] text-on-ink">{HERO.text}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <CtaLink href={LANDING_LINKS.signUp} onDark>
              Criar conta grátis
            </CtaLink>
            <CtaLink href={LANDING_LINKS.signIn} variant="secondary" onDark>
              Já tenho conta
            </CtaLink>
          </div>
          <p className="mt-4 text-sm text-on-ink-muted">{HERO.note}</p>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[15px] text-on-ink">
            {HERO.highlights.map((text) => (
              <li key={text} className="flex items-center gap-2">
                <Check aria-hidden className="size-4 shrink-0 text-[#8fcbb2]" />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex justify-center lg:justify-end">
          <SamplePreview />
        </div>
      </Container>
    </section>
  );
}
