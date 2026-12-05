import {
  Baby,
  Cake,
  Gift,
  HandHeart,
  HeartHandshake,
  PartyPopper,
  PiggyBank,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { Skeleton } from "@/components/ui/skeleton";
import {
  eventHref,
  eventRoleLabel,
  eventTypeLabel,
  eventWhen,
  type EventSummary,
} from "@/lib/events";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  cha_de_bebe: Baby,
  aniversario: Cake,
  vaquinha: PiggyBank,
  ajuda: HeartHandshake,
  doacao: HandHeart,
  outro: PartyPopper,
};

function EventIcon({ event }: { event: EventSummary }) {
  const className = "size-5 shrink-0 text-accent";
  if (event.kind === "secret_santa") return <Gift aria-hidden className={className} />;
  const Icon = (event.category && CATEGORY_ICONS[event.category]) || PartyPopper;
  return <Icon aria-hidden className={className} />;
}

export const EVENT_GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4";

/**
 * One event: the whole card is the link. No `article` or `h3`: the e2e suite counts those for
 * lists and items.
 */
export function EventCard({ event }: { event: EventSummary }) {
  const href = eventHref(event);
  if (!href) return null;
  const when = eventWhen(event);
  return (
    <Link
      href={href}
      data-event-id={event.id}
      className="flex h-full min-h-[168px] flex-col rounded-3xl bg-cream p-5 transition-colors outline-none hover:bg-surface focus-visible:ring-[1.4px] focus-visible:ring-accent"
    >
      <span className="flex items-center gap-2">
        <EventIcon event={event} />
        <span className="min-w-0 flex-1 truncate text-xs font-bold tracking-[1.2px] text-muted uppercase">
          {eventTypeLabel(event)}
        </span>
        <span className="shrink-0 rounded-full bg-chip px-2 py-1 text-xs font-bold text-ink">
          {eventRoleLabel(event.role)}
        </span>
      </span>
      <span className="mt-3 line-clamp-2 font-display text-2xl leading-tight font-semibold [overflow-wrap:anywhere]">
        {event.title}
      </span>
      <span className="mt-1 block text-sm text-muted">{when ?? "Data a combinar"}</span>
      <span className="mt-auto pt-3">
        <span
          className={cn(
            "flex items-center gap-1.5 text-sm font-semibold",
            event.attention ? "text-accent" : "text-ink",
          )}
        >
          {event.attention ? (
            <span aria-hidden className="size-2 shrink-0 rounded-full bg-accent" />
          ) : null}
          {event.statusLabel}
        </span>
        {event.detail ? (
          <span className="mt-0.5 block text-sm text-muted">{event.detail}</span>
        ) : null}
      </span>
    </Link>
  );
}

/** Same size as `EventCard`, for the loading state. */
export function EventCardSkeleton() {
  return (
    <span className="flex min-h-[168px] flex-col rounded-3xl bg-cream p-5">
      <span className="flex items-center gap-2">
        <Skeleton className="size-5 rounded-full" />
        <Skeleton className="h-3 w-28" />
        <Skeleton className="ml-auto h-6 w-24 rounded-full" />
      </span>
      <Skeleton className="mt-3 h-7 w-3/4" />
      <Skeleton className="mt-2 h-4 w-40" />
      <Skeleton className="mt-auto h-4 w-36" />
    </span>
  );
}
