import { Container, CtaLink } from "@/components/landing/parts";
import { HERO, LANDING_LINKS } from "@/lib/landing";

export function FinalCta() {
  return (
    <section aria-labelledby="comecar" className="pb-20 sm:pb-24">
      <Container>
        <div
          data-reveal
          className="rounded-3xl bg-brand px-6 py-14 text-center text-brand-cream sm:px-12"
        >
          <h2
            id="comecar"
            className="mx-auto max-w-[20ch] font-display text-[32px] leading-[1.1] font-semibold text-balance sm:text-[44px]"
          >
            Sua próxima lista de presentes começa agora
          </h2>
          <p className="mx-auto mt-4 max-w-[52ch] text-lg leading-[1.5] text-on-ink">
            Crie a conta, cole o primeiro link e mande para quem vai te presentear.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <CtaLink href={LANDING_LINKS.signUp} onDark>
              Criar conta grátis
            </CtaLink>
            <CtaLink href={LANDING_LINKS.signIn} variant="secondary" onDark>
              Já tenho conta
            </CtaLink>
          </div>
          <p className="mt-4 text-sm text-on-ink-muted">{HERO.note}</p>
        </div>
      </Container>
    </section>
  );
}
