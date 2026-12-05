import { Container, SectionHeading } from "@/components/landing/parts";
import { HOW_IT_WORKS, type Step } from "@/lib/landing";
import { cn } from "@/lib/utils";

export function HowItWorks() {
  return (
    <section aria-labelledby="como-funciona" className="scroll-mt-20 py-20 sm:py-24">
      <Container>
        <SectionHeading
          id="como-funciona"
          eyebrow="Como funciona"
          title="Três passos e sua lista está no ar"
        >
          Sem instalar nada: funciona no navegador do celular e do computador.
        </SectionHeading>
        <Steps steps={HOW_IT_WORKS} className="mt-10" />
      </Container>
    </section>
  );
}

/** Numbered steps in cards. Also used by the secret Santa section, on the dark panel. */
export function Steps({
  steps,
  onDark = false,
  className,
}: {
  steps: readonly Step[];
  onDark?: boolean;
  className?: string;
}) {
  return (
    <ol className={cn("grid gap-4 md:grid-cols-3", className)}>
      {steps.map((step, index) => (
        <li
          key={step.title}
          data-reveal
          className={cn(
            "rounded-3xl p-6",
            onDark ? "border border-white/12 bg-white/5" : "bg-cream",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "grid size-10 place-items-center rounded-full font-display text-lg font-semibold",
              onDark ? "bg-brand-cream/10 text-brand-cream" : "bg-chip text-ink",
            )}
          >
            {index + 1}
          </span>
          <h3 className="mt-4 font-display text-[22px] leading-[1.2] font-semibold">
            <span className="sr-only">Passo {index + 1}: </span>
            {step.title}
          </h3>
          <p className={cn("mt-2 leading-[1.5]", onDark ? "text-on-ink" : "text-muted")}>
            {step.text}
          </p>
        </li>
      ))}
    </ol>
  );
}
