import { ChevronDown } from "lucide-react";

import { Container, SectionHeading } from "@/components/landing/parts";
import { FAQS } from "@/lib/landing";

/** Questions as native <details>: they open with the keyboard and without any JavaScript. */
export function LandingFaq() {
  return (
    <section
      aria-labelledby="perguntas"
      className="scroll-mt-20 border-t border-line py-20 sm:py-24"
    >
      <Container className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
        <SectionHeading id="perguntas" eyebrow="Perguntas" title="Perguntas frequentes">
          Ficou alguma dúvida? Estas são as mais comuns.
        </SectionHeading>
        <div className="divide-y divide-line border-y border-line" data-reveal>
          {FAQS.map((faq) => (
            <details key={faq.question} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-5 text-lg font-semibold outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
                {faq.question}
                <ChevronDown
                  aria-hidden
                  className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
              </summary>
              <p className="pb-5 leading-[1.6] text-muted">{faq.answer}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
