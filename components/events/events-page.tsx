"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarHeart, Plus } from "lucide-react";
import Link from "next/link";

import { EVENT_GRID, EventCard, EventCardSkeleton } from "@/components/events/event-card";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { LoadingRegion } from "@/components/ui/skeleton";
import { ApiError, fetchEvents } from "@/lib/client-api";
import { EVENTS_KEY, splitEvents, type EventSummary } from "@/lib/events";

function EventGrid({ events, label }: { events: EventSummary[]; label: string }) {
  return (
    <ul className={`mt-4 ${EVENT_GRID}`} aria-label={label}>
      {events.map((event) => (
        <li key={event.id}>
          <EventCard event={event} />
        </li>
      ))}
    </ul>
  );
}

/** "Meus eventos": every live event the account organizes or takes part in. */
export function EventsPage() {
  const events = useQuery({ queryKey: EVENTS_KEY, queryFn: fetchEvents });
  const { upcoming, past } = splitEvents(events.data ?? []);

  return (
    <div className="pb-8">
      <Link href="/" className="text-sm font-semibold text-muted">
        Suas listas
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-[32px] leading-[1.05] font-semibold">Meus eventos</h1>
        <Button asChild>
          <Link href="/amigo-secreto/novo">
            <Plus />
            Criar amigo secreto
          </Link>
        </Button>
      </div>
      <p className="mt-2 text-muted">
        Os eventos que você organiza e aqueles de que participa com a sua conta.
      </p>

      {events.isPending ? (
        <LoadingRegion label="Carregando seus eventos" className={`mt-6 ${EVENT_GRID}`}>
          <EventCardSkeleton />
          <EventCardSkeleton />
          <EventCardSkeleton />
        </LoadingRegion>
      ) : events.isError ? (
        <LoadError
          className="mt-6"
          message={
            events.error instanceof ApiError
              ? events.error.message
              : "Não foi possível carregar seus eventos."
          }
          onRetry={() => void events.refetch()}
        />
      ) : events.data.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-cream p-6 text-center">
          <CalendarHeart aria-hidden className="mx-auto size-10 text-accent" />
          <p className="mt-3 font-semibold">Nenhum evento ainda</p>
          <p className="mt-1 text-sm text-muted">
            Crie um amigo secreto em menos de um minuto, ou entre em um pelo link que te mandaram.
          </p>
        </div>
      ) : (
        <>
          <section aria-labelledby="events-upcoming" className="mt-6">
            <h2 id="events-upcoming" className="font-display text-2xl font-semibold">
              Próximos
            </h2>
            {upcoming.length > 0 ? (
              <EventGrid events={upcoming} label="Próximos eventos" />
            ) : (
              <p className="mt-2 text-muted">Nenhum evento pela frente.</p>
            )}
          </section>
          {past.length > 0 ? (
            <section aria-labelledby="events-past" className="mt-10">
              <h2 id="events-past" className="font-display text-2xl font-semibold">
                Já aconteceram
              </h2>
              <EventGrid events={past} label="Eventos que já aconteceram" />
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
