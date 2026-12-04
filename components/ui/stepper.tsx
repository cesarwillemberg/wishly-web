"use client";

import { Check } from "lucide-react";
import { useEffect, useRef } from "react";

import { gsap, play } from "@/components/motion/gsap";
import { DURATION, EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type StepperStep = { id: string; label: string };

/**
 * Where the person is in a form with a few steps: a bar that fills as they go, and the steps with
 * what is done. On a phone the labels shrink to "Etapa 2 de 3" and the current name.
 */
export function Stepper({
  steps,
  current,
  label = "do cadastro",
}: {
  steps: readonly StepperStep[];
  current: number;
  /** Ends the accessible names: "Etapas {label}", "Progresso {label}". */
  label?: string;
}) {
  const fill = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  const progress = (current + 1) / steps.length;

  useEffect(() => {
    const element = fill.current;
    if (!element) return;
    // The first paint shows the right width at once; only later steps glide.
    if (!mounted.current) {
      mounted.current = true;
      gsap.set(element, { scaleX: progress });
      return;
    }
    play(element, null, { scaleX: progress, duration: DURATION.slow, ease: EASE.move }, element);
  }, [progress]);

  return (
    <nav aria-label={`Etapas ${label}`}>
      <p className="text-xs font-bold tracking-[1.2px] text-muted uppercase">
        Etapa {current + 1} de {steps.length}
        <span className="sr-only">: {steps[current]?.label}</span>
      </p>
      <div
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={steps.length}
        aria-valuenow={current + 1}
        aria-label={`Progresso ${label}`}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-line"
      >
        <div
          ref={fill}
          className="h-full origin-left rounded-full bg-accent"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>
      <ol className="mt-4 grid grid-cols-3 gap-2">
        {steps.map((step, index) => {
          const done = index < current;
          const here = index === current;
          return (
            <li
              key={step.id}
              aria-current={here ? "step" : undefined}
              className="flex min-w-0 items-center gap-2"
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors",
                  done && "border-accent bg-accent text-on-accent",
                  here && "border-accent text-accent",
                  !done && !here && "border-control text-muted",
                )}
              >
                {done ? <Check strokeWidth={3} className="size-3.5" /> : index + 1}
              </span>
              <span
                className={cn(
                  "truncate text-sm",
                  here ? "font-semibold text-ink" : "text-muted",
                  !here && "max-sm:sr-only",
                )}
              >
                {step.label}
                {done ? <span className="sr-only"> (concluída)</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
