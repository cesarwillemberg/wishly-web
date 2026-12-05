import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { EventTypeIcon } from "@/components/events/event-icons";
import { EVENT_TYPES, type EventTypeOption } from "@/lib/events";

const CARD = "flex h-full min-h-[132px] flex-col rounded-3xl p-5";

function TypeContent({ type, soon }: { type: EventTypeOption; soon: boolean }) {
  return (
    <>
      <span className="flex items-center gap-2">
        <EventTypeIcon kind={type.id} className="size-6" />
        <span className="min-w-0 flex-1 font-display text-xl leading-tight font-semibold">
          {type.label}
        </span>
        {soon ? (
          <span className="shrink-0 rounded-full bg-chip px-2 py-1 text-xs font-bold text-ink">
            Em breve
          </span>
        ) : null}
      </span>
      <span className="mt-2 block text-sm leading-[1.4] text-muted">{type.description}</span>
    </>
  );
}

/**
 * "Criar evento": one card per kind. Only the kinds with an `href` can be created; the others are
 * plain blocks marked "Em breve", so the keyboard stops only on what works. No `article` or `h3`:
 * the e2e suite counts those for lists and items.
 */
export function NewEventPage() {
  return (
    <div className="pb-8">
      <Link
        href="/eventos"
        className="inline-flex items-center gap-1 text-sm font-semibold text-muted"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Meus eventos
      </Link>
      <h1 className="mt-3 font-display text-[32px] leading-[1.05] font-semibold">Criar evento</h1>
      <p className="mt-2 text-muted">Escolha o tipo de evento.</p>
      <ul
        aria-label="Tipos de evento"
        className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-4"
      >
        {EVENT_TYPES.map((type) => (
          <li key={type.id}>
            {type.href ? (
              <Link
                href={type.href}
                className={`${CARD} bg-cream transition-colors outline-none hover:bg-surface focus-visible:ring-[1.4px] focus-visible:ring-accent`}
              >
                <TypeContent type={type} soon={false} />
              </Link>
            ) : (
              <div
                data-event-type={type.id}
                aria-disabled="true"
                className={`${CARD} bg-cream/60 opacity-70`}
              >
                <TypeContent type={type} soon />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
