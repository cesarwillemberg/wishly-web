import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** One plan with its price and what it includes. Used by /plano and the landing page. */
export function PlanCard({
  title,
  price,
  period,
  note,
  features,
  current = false,
  highlight = false,
  heading: Heading = "h2",
  children,
}: {
  title: string;
  price: string;
  period: string;
  note?: string;
  features: string[];
  current?: boolean;
  highlight?: boolean;
  /** The title's level: h2 on /plano, h3 inside the landing's plans section. */
  heading?: "h2" | "h3";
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
        <Heading className="font-display text-2xl font-semibold">{title}</Heading>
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
