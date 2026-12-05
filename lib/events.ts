import { formatEventDate, slugOk } from "./secret-santa.ts";

/**
 * "Meus eventos": every kind of event of the account (`GET /api/me/events`). The API writes the
 * status texts in pt-BR, so a new kind needs a link and an icon here, not new wording.
 */

export type EventKind = "secret_santa";
export type EventRole = "organizer" | "participant";

export type EventSummary = {
  id: string;
  kind: EventKind;
  kindLabel: string;
  category: string | null;
  customLabel: string | null;
  title: string;
  startsAt: string | null;
  createdAt: string;
  role: EventRole;
  status: string;
  statusLabel: string;
  detail: string | null;
  /** Something waits for this person, such as a draw they have not seen. */
  attention: boolean;
  /** Secret Santa: the group slug a participant opens. Null for organizers. */
  publicId: string | null;
};

/** Categories of the custom events to come. Same ids as `EventCategory` in the API (`app/rows.py`). */
export type EventCategory =
  "cha_de_bebe" | "aniversario" | "vaquinha" | "ajuda" | "doacao" | "outro";

export type EventTypeOption = {
  /** `secret_santa`, or the category of a custom event. */
  id: EventKind | EventCategory;
  label: string;
  description: string;
  /** Where creating it starts. Null while the type cannot be created yet ("Em breve"). */
  href: string | null;
};

/** What "Criar evento" offers. A type becomes available by giving it an `href`. */
export const EVENT_TYPES: readonly EventTypeOption[] = [
  {
    id: "secret_santa",
    label: "Amigo secreto",
    description: "Sorteio pelo WhatsApp, sem ninguém precisar de conta.",
    href: "/amigo-secreto/novo",
  },
  {
    id: "cha_de_bebe",
    label: "Chá de bebê",
    description: "Lista de presentes para o bebê.",
    href: null,
  },
  {
    id: "aniversario",
    label: "Aniversário",
    description: "Junte os presentes que você quer ganhar.",
    href: null,
  },
  {
    id: "vaquinha",
    label: "Vaquinha",
    description: "Junte dinheiro para um presente ou um objetivo.",
    href: null,
  },
  {
    id: "ajuda",
    label: "Ajuda",
    description: "Peça apoio para alguém que precisa.",
    href: null,
  },
  {
    id: "doacao",
    label: "Doação",
    description: "Arrecade itens ou valores para uma causa.",
    href: null,
  },
  { id: "outro", label: "Outro", description: "Um evento do seu jeito.", href: null },
];

/** React Query key of `GET /api/me/events`. Anything that changes an event invalidates it. */
export const EVENTS_KEY = ["events"] as const;

/** How many events the home page shows. */
export const HOME_EVENTS = 3;
/** Days after its date that an event still shows on the home page. */
export const PAST_DAYS_ON_HOME = 7;
const DAY_MS = 86_400_000;

type Raw = Record<string, unknown>;

function record(value: unknown): Raw | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : null;
}

function str(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function parseEvent(value: unknown): EventSummary | null {
  const raw = record(value);
  const id = str(raw?.id);
  const title = str(raw?.title);
  const statusLabel = str(raw?.status_label);
  if (!raw || !id || title === null || !statusLabel) return null;
  // A kind this version of the site does not know yet is left out.
  if (raw.kind !== "secret_santa") return null;
  const role: EventRole | null =
    raw.role === "organizer" ? "organizer" : raw.role === "participant" ? "participant" : null;
  if (!role) return null;
  const event: EventSummary = {
    id,
    kind: raw.kind,
    kindLabel: str(raw.kind_label) ?? "Evento",
    category: str(raw.category),
    customLabel: str(raw.custom_label),
    title,
    startsAt: str(raw.starts_at),
    createdAt: str(raw.created_at) ?? "",
    role,
    status: str(raw.status) ?? "",
    statusLabel,
    detail: str(raw.detail),
    attention: raw.attention === true,
    publicId: role === "participant" ? str(raw.public_id) : null,
  };
  return eventHref(event) ? event : null;
}

export function parseEvents(value: unknown): EventSummary[] {
  const events = record(value)?.events;
  if (!Array.isArray(events)) return [];
  return events.map(parseEvent).filter((event): event is EventSummary => event !== null);
}

/** Where a card leads. Null drops the event: a participant link must be a real group slug. */
export function eventHref(event: EventSummary): string | null {
  if (event.role === "organizer") return `/amigo-secreto/${encodeURIComponent(event.id)}`;
  return event.publicId && slugOk(event.publicId) ? `/g/${event.publicId}` : null;
}

/** "Amigo secreto", or the name the person gave a custom event. */
export function eventTypeLabel(event: EventSummary): string {
  return event.customLabel?.trim() || event.kindLabel;
}

export function eventRoleLabel(role: EventRole): string {
  return role === "organizer" ? "Organizador" : "Participante";
}

export function eventWhen(event: EventSummary): string | null {
  return event.startsAt ? formatEventDate(event.startsAt) : null;
}

function startTime(event: EventSummary): number | null {
  if (!event.startsAt) return null;
  const time = new Date(event.startsAt).getTime();
  return Number.isNaN(time) ? null : time;
}

/** The event's date has passed. Events without a date never have. */
export function eventPast(event: EventSummary, now: Date = new Date()): boolean {
  const time = startTime(event);
  return time !== null && time < now.getTime();
}

/**
 * The home page's few: in the API's order (upcoming, then without a date, then past), leaving out
 * those that happened more than `PAST_DAYS_ON_HOME` days ago.
 */
export function homeEvents(events: EventSummary[], now: Date = new Date()): EventSummary[] {
  const cutoff = now.getTime() - PAST_DAYS_ON_HOME * DAY_MS;
  return events
    .filter((event) => {
      const time = startTime(event);
      return time === null || time >= cutoff;
    })
    .slice(0, HOME_EVENTS);
}

/** For "Meus eventos": what is still ahead (or has no date) and what already happened. */
export function splitEvents(
  events: EventSummary[],
  now: Date = new Date(),
): { upcoming: EventSummary[]; past: EventSummary[] } {
  const upcoming: EventSummary[] = [];
  const past: EventSummary[] = [];
  for (const event of events) (eventPast(event, now) ? past : upcoming).push(event);
  return { upcoming, past };
}
