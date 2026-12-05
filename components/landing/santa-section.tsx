import { Check } from "lucide-react";

import { Steps } from "@/components/landing/how-it-works";
import { SantaIllustration } from "@/components/landing/illustrations";
import { Container, CtaLink, SectionHeading } from "@/components/landing/parts";
import { LANDING_LINKS, SANTA } from "@/lib/landing";

export function SantaSection() {
  return (
    <section
      aria-labelledby="amigo-secreto"
      className="scroll-mt-20 bg-brand py-20 text-brand-cream sm:py-24"
    >
      <Container>
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <SectionHeading id="amigo-secreto" eyebrow={SANTA.eyebrow} title={SANTA.title} onDark>
              {SANTA.text}
            </SectionHeading>
            <ul className="mt-6 grid gap-3" data-reveal>
              {SANTA.points.map((point) => (
                <li key={point} className="flex items-start gap-3 leading-[1.45] text-on-ink">
                  <Check aria-hidden className="mt-1 size-4 shrink-0 text-[#8fcbb2]" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-8" data-reveal>
              <CtaLink href={LANDING_LINKS.santa} onDark>
                Criar um amigo secreto
              </CtaLink>
            </div>
          </div>
          <SantaIllustration />
        </div>
        <Steps steps={SANTA.steps} onDark className="mt-14" />
      </Container>
    </section>
  );
}
