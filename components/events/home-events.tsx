"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarHeart, Plus } from "lucide-react";
import Link from "next/link";

import { EVENT_GRID, EventCard, EventCardSkeleton } from "@/components/events/event-card";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { LoadingRegion } from "@/components/ui/skeleton";
import { ApiError, fetchEvents } from "@/lib/client-api";
import { EVENTS_KEY, homeEvents } from "@/lib/events";

function CreateSanta({ variant = "outline" }: { variant?: "outline" | "default" }) {
  return (
    <Button asChild variant={variant}>
      <Link href="/amigo-secreto/novo">
        <Plus />
        Criar amigo secreto
      </Link>
    </Button>
  );
}

/** "Meus eventos" on the home page, below the lists: the next few, and a way to see them all. */
export function HomeEvents() {
  const events = useQuery({ queryKey: EVENTS_KEY, queryFn: fetchEvents });
  const shown = events.data ? homeEvents(events.data) : [];
  const any = Boolean(events.data?.length);

  return (
    <section aria-labelledby="home-events" className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="home-events" className="font-display text-[26px] leading-tight font-semibold">
          Meus eventos
        </h2>
        {any ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="ghost">
              <Link href="/eventos">Ver todos</Link>
            </Button>
            <CreateSanta />
          </div>
        ) : null}
      </div>

      {events.isPending ? (
        <LoadingRegion label="Carregando seus eventos" className={`mt-4 ${EVENT_GRID}`}>
          <EventCardSkeleton />
          <EventCardSkeleton />
        </LoadingRegion>
      ) : events.isError ? (
        <LoadError
          className="mt-4"
          message={
            events.error instanceof ApiError
              ? events.error.message
              : "Não foi possível carregar seus eventos."
          }
          onRetry={() => void events.refetch()}
        />
      ) : !any ? (
        <div className="mt-4 flex flex-col items-start gap-3 rounded-3xl bg-cream p-5 sm:flex-row sm:items-center">
          <CalendarHeart aria-hidden className="size-8 shrink-0 text-accent" />
          <p className="flex-1 leading-[1.4] text-muted">
            Nenhum evento ainda. Organize um amigo secreto, ou entre em um pelo link que te
            mandaram.
          </p>
          <CreateSanta variant="default" />
        </div>
      ) : shown.length === 0 ? (
        <p className="mt-4 rounded-3xl bg-cream p-5 leading-[1.4] text-muted">
          Nenhum evento nos próximos dias. Os que já aconteceram estão em “Ver todos”.
        </p>
      ) : (
        <ul className={`mt-4 ${EVENT_GRID}`} aria-label="Próximos eventos">
          {shown.map((event) => (
            <li key={event.id}>
              <EventCard event={event} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
