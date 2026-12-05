import { buyHref } from "./domain.ts";
import { formatMoney, parseUserPrice } from "./money.ts";

/** Secret Santa ("amigo secreto"): types, response parsers and pure text/date rules. */

export type SantaStatus = "draft" | "drawn";

export type OrganizerParticipant = {
  id: string;
  name: string;
  claimed: boolean;
  viewed: boolean;
  hasWishlist: boolean;
  /** The organizer's own person, tied to their account. */
  isMe: boolean;
};

export type SantaExclusion = { giverId: string; receiverId: string };

export type OrganizerGroup = {
  id: string;
  slug: string;
  name: string;
  eventAt: string | null;
  budgetMinCents: number | null;
  budgetMaxCents: number | null;
  allowSelfJoin: boolean;
  avoidReciprocal: boolean;
  status: SantaStatus;
  drawVersion: number;
  relaxed: boolean;
  drawnAt: string | null;
  deleteAfter: string;
  createdAt: string;
  participants: OrganizerParticipant[];
  exclusions: SantaExclusion[];
};

export type GroupSummary = {
  id: string;
  slug: string;
  name: string;
  eventAt: string | null;
  status: SantaStatus;
  deleteAfter: string;
  joined: number;
  total: number;
  createdAt: string;
};

export type PublicParticipant = { id: string; name: string; claimed: boolean };

export type PublicGroup = {
  slug: string;
  name: string;
  eventAt: string | null;
  budgetMinCents: number | null;
  budgetMaxCents: number | null;
  status: SantaStatus;
  drawVersion: number;
  deleteAfter: string;
  allowSelfJoin: boolean;
  participants: PublicParticipant[];
};

export type SantaWish = {
  id: string;
  title: string;
  url: string | null;
  /** What a click opens: the link with the store's affiliate code, or `url`. */
  buyUrl: string | null;
  priceCents: number | null;
};

export type LinkedItem = {
  id: string;
  name: string;
  url: string | null;
  buyUrl: string | null;
  price: number | null;
  currency: string | null;
  image: string | null;
};

export type LinkedList = { name: string; items: LinkedItem[] };

export type SantaMe = {
  me: {
    id: string;
    name: string;
    hasEmail: boolean;
    wishes: SantaWish[];
    list: LinkedList | null;
    listId: string | null;
  };
  group: PublicGroup;
  viewed: boolean;
  seenPreviousVersion: boolean;
  /** Came in through the Wishly session, not a personal link. */
  viaAccount: boolean;
  /** The organizer taking part. They untie in the group panel, not with "Remover da minha conta". */
  organizer: boolean;
  receiver: { name: string; wishes: SantaWish[]; list: LinkedList | null } | null;
};

export const MAX_PARTICIPANTS = 100;
export const MAX_NAME = 40;
export const MAX_WISHES = 30;
export const MAX_WISH_TITLE = 80;
export const MAX_WISH_URL = 2000;
const MAX_CENTS = 10_000_000;
export const DAYS_AFTER_EVENT = 60;
export const DAYS_WITHOUT_EVENT = 120;
const DAY_MS = 86_400_000;
export const TIME_ZONE = "America/Sao_Paulo";

const SLUG = /^[1-9A-HJ-NP-Za-km-z]{12}$/;

export function slugOk(slug: string): boolean {
  return SLUG.test(slug);
}

// --- Parsers (snake_case from the API to camelCase) ---

type Raw = Record<string, unknown>;

function record(value: unknown): Raw | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : null;
}

function str(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function status(value: unknown): SantaStatus {
  return value === "drawn" ? "drawn" : "draft";
}

function list<T>(value: unknown, parse: (item: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  return value.map(parse).filter((item): item is T => item !== null);
}

function parseOrganizerParticipant(value: unknown): OrganizerParticipant | null {
  const raw = record(value);
  const id = str(raw?.id);
  const name = str(raw?.name);
  if (!raw || !id || name === null) return null;
  return {
    id,
    name,
    claimed: raw.claimed === true,
    viewed: raw.viewed === true,
    hasWishlist: raw.has_wishlist === true,
    isMe: raw.is_me === true,
  };
}

function parseExclusion(value: unknown): SantaExclusion | null {
  const raw = record(value);
  const giverId = str(raw?.giver_id);
  const receiverId = str(raw?.receiver_id);
  return giverId && receiverId ? { giverId, receiverId } : null;
}

export function parseOrganizerGroup(value: unknown): OrganizerGroup | null {
  const raw = record(value);
  const id = str(raw?.id);
  const slug = str(raw?.slug);
  const name = str(raw?.name);
  const deleteAfter = str(raw?.delete_after);
  if (!raw || !id || !slug || name === null || !deleteAfter) return null;
  return {
    id,
    slug,
    name,
    eventAt: str(raw.event_at),
    budgetMinCents: num(raw.budget_min_cents),
    budgetMaxCents: num(raw.budget_max_cents),
    allowSelfJoin: raw.allow_self_join !== false,
    avoidReciprocal: raw.avoid_reciprocal === true,
    status: status(raw.status),
    drawVersion: num(raw.draw_version) ?? 0,
    relaxed: raw.relaxed === true,
    drawnAt: str(raw.drawn_at),
    deleteAfter,
    createdAt: str(raw.created_at) ?? "",
    participants: list(raw.participants, parseOrganizerParticipant),
    exclusions: list(raw.exclusions, parseExclusion),
  };
}

function parseSummary(value: unknown): GroupSummary | null {
  const raw = record(value);
  const id = str(raw?.id);
  const slug = str(raw?.slug);
  const name = str(raw?.name);
  const deleteAfter = str(raw?.delete_after);
  if (!raw || !id || !slug || name === null || !deleteAfter) return null;
  return {
    id,
    slug,
    name,
    eventAt: str(raw.event_at),
    status: status(raw.status),
    deleteAfter,
    joined: num(raw.joined) ?? 0,
    total: num(raw.total) ?? 0,
    createdAt: str(raw.created_at) ?? "",
  };
}

export function parseGroupList(value: unknown): GroupSummary[] {
  return list(record(value)?.groups, parseSummary);
}

function parsePublicParticipant(value: unknown): PublicParticipant | null {
  const raw = record(value);
  const id = str(raw?.id);
  const name = str(raw?.name);
  return raw && id && name !== null ? { id, name, claimed: raw.claimed === true } : null;
}

export function parsePublicGroup(value: unknown): PublicGroup | null {
  const raw = record(value);
  const slug = str(raw?.slug);
  const name = str(raw?.name);
  const deleteAfter = str(raw?.delete_after);
  if (!raw || !slug || name === null || !deleteAfter) return null;
  return {
    slug,
    name,
    eventAt: str(raw.event_at),
    budgetMinCents: num(raw.budget_min_cents),
    budgetMaxCents: num(raw.budget_max_cents),
    status: status(raw.status),
    drawVersion: num(raw.draw_version) ?? 0,
    deleteAfter,
    allowSelfJoin: raw.allow_self_join === true,
    participants: list(raw.participants, parsePublicParticipant),
  };
}

function parseWish(value: unknown): SantaWish | null {
  const raw = record(value);
  const id = str(raw?.id);
  const title = str(raw?.title);
  if (!raw || !id || title === null) return null;
  return {
    id,
    title,
    url: str(raw.url),
    buyUrl: buyHref(raw.buy_url, raw.url),
    priceCents: num(raw.price_cents),
  };
}

export function parseWishes(value: unknown): SantaWish[] {
  return list(record(value)?.wishes, parseWish);
}

function parseLinkedItem(value: unknown): LinkedItem | null {
  const raw = record(value);
  const id = str(raw?.id);
  const name = str(raw?.name);
  if (!raw || !id || name === null) return null;
  return {
    id,
    name,
    url: str(raw.url),
    buyUrl: buyHref(raw.buy_url, raw.url),
    price: num(raw.price),
    currency: str(raw.currency),
    image: str(raw.image),
  };
}

function parseLinkedList(value: unknown): LinkedList | null {
  const raw = record(value);
  const name = str(raw?.name);
  return raw && name !== null ? { name, items: list(raw.items, parseLinkedItem) } : null;
}

export function parseSantaMe(value: unknown): SantaMe | null {
  const raw = record(value);
  const me = record(raw?.me);
  const group = parsePublicGroup(raw?.group);
  const id = str(me?.id);
  const name = str(me?.name);
  if (!raw || !me || !group || !id || name === null) return null;
  const receiver = record(raw.receiver);
  const receiverName = str(receiver?.name);
  return {
    me: {
      id,
      name,
      hasEmail: me.has_email === true,
      wishes: list(me.wishes, parseWish),
      list: parseLinkedList(me.list),
      listId: str(me.list_id),
    },
    group,
    viewed: raw.viewed === true,
    seenPreviousVersion: raw.seen_previous_version === true,
    viaAccount: raw.via_account === true,
    organizer: raw.organizer === true,
    receiver:
      receiver && receiverName !== null
        ? {
            name: receiverName,
            wishes: list(receiver.wishes, parseWish),
            list: parseLinkedList(receiver.list),
          }
        : null,
  };
}

/** `token` is null when the name went to the signed-in account: that person comes in through the session. */
export function parseClaim(value: unknown): { token: string | null; participantId: string } | null {
  const raw = record(value);
  const participantId = str(raw?.participant_id);
  if (!raw || !participantId) return null;
  if (raw.token === null) return { token: null, participantId };
  const token = str(raw.token);
  return token ? { token, participantId } : null;
}

/**
 * Image path from the API (`/api/secret-santa/...`) as the public BFF serves it. Anything else is
 * dropped, so a stored value can never point the browser somewhere unexpected.
 */
export function linkedImageSrc(apiPath: string | null): string | null {
  if (!apiPath) return null;
  const match = /^\/api\/(secret-santa\/[A-Za-z0-9_-]+\/items\/[A-Za-z0-9_-]+\/image)\?(.*)$/.exec(
    apiPath,
  );
  if (!match) return null;
  const query = new URLSearchParams(match[2]);
  const v = query.get("v") ?? "";
  const sig = query.get("sig") ?? "";
  if (!/^[A-Za-z0-9]{1,64}$/.test(v) || !/^[A-Za-z0-9]{1,64}$/.test(sig)) return null;
  return `/api/public/${match[1]}?${new URLSearchParams({ v, sig }).toString()}`;
}

// --- Names ---

export function collapse(value: string): string {
  return value.split(/\s+/).filter(Boolean).join(" ");
}

export function nameKey(name: string): string {
  return collapse(name).toLocaleLowerCase("pt-BR");
}

export type PastedNames = { names: string[]; skipped: string[] };

/** One name per line. Repeated names (ignoring case and spaces) and names over 40 are skipped. */
export function parsePastedNames(text: string, existing: string[] = []): PastedNames {
  const seen = new Set(existing.map(nameKey));
  const names: string[] = [];
  const skipped: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const name = collapse(line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, ""));
    if (!name) continue;
    const key = nameKey(name);
    if (
      name.length > MAX_NAME ||
      seen.has(key) ||
      existing.length + names.length >= MAX_PARTICIPANTS
    ) {
      skipped.push(name);
      continue;
    }
    seen.add(key);
    names.push(name);
  }
  return { names, skipped };
}

// --- Money ---

export type BudgetInput = { ok: true; cents: number | null } | { ok: false };

/** "R$ 50", "50,00" or "" (no value) into cents. */
export function parseBudgetInput(input: string): BudgetInput {
  if (!input.trim()) return { ok: true, cents: null };
  const value = parseUserPrice(input);
  if (value === null) return { ok: false };
  const cents = Math.round(value * 100);
  return cents > MAX_CENTS ? { ok: false } : { ok: true, cents };
}

export function formatCents(cents: number): string {
  return formatMoney(cents / 100, "BRL");
}

export function centsToInput(cents: number | null): string {
  return cents === null ? "" : formatCents(cents).replace("R$ ", "");
}

export type BudgetRange = { min: number | null; max: number | null };
export type BudgetStatus = "inside" | "outside" | "unknown";

/** Whether a price in cents fits the group's range. Without a price or a range there is nothing to say. */
export function budgetStatus(cents: number | null, range: BudgetRange): BudgetStatus {
  if (cents === null || (range.min === null && range.max === null)) return "unknown";
  if (range.min !== null && cents < range.min) return "outside";
  if (range.max !== null && cents > range.max) return "outside";
  return "inside";
}

/** A linked Wishly item's price in cents, only when it is in reais (or has no currency). */
export function linkedItemCents(price: number | null, currency: string | null): number | null {
  if (price === null) return null;
  const code = (currency ?? "").toUpperCase();
  if (code && code !== "BRL") return null;
  return Math.round(price * 100);
}

export const OUTSIDE_BUDGET = "Fora do valor combinado";

/** Shown under the price field while it is outside the range. Saving is still allowed. */
export function budgetWarning(range: BudgetRange): string | null {
  const label = budgetLabel(range.min, range.max);
  return label ? `${OUTSIDE_BUDGET} (${label}). Dá para salvar mesmo assim.` : null;
}

export function budgetLabel(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) return `${formatCents(min)} a ${formatCents(max)}`;
  if (max !== null) return `até ${formatCents(max)}`;
  if (min !== null) return `a partir de ${formatCents(min)}`;
  return null;
}

// --- Dates (stored in UTC, shown in Brasília time) ---

const LONG_DATE = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: TIME_ZONE,
});
const DATE_TIME = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

export function formatLongDate(iso: string): string {
  return LONG_DATE.format(new Date(iso));
}

export function formatEventDate(iso: string): string {
  return DATE_TIME.format(new Date(iso));
}

export function deleteNotice(deleteAfter: string, hasEvent: boolean): string {
  const reason = hasEvent
    ? `${DAYS_AFTER_EVENT} dias depois do evento`
    : `${DAYS_WITHOUT_EVENT} dias depois da criação`;
  return `Este grupo e os dados de todos os participantes serão apagados em ${formatLongDate(
    deleteAfter,
  )} (${reason}).`;
}

/** The API refuses an event date earlier than yesterday. */
export function eventTooEarly(iso: string, now: Date = new Date()): boolean {
  return new Date(iso).getTime() < now.getTime() - DAY_MS;
}

/** The deletion date the API will set, for the review step before the group exists. */
export function expectedDeleteAfter(eventAt: string | null, now: Date = new Date()): string {
  const base = eventAt ? new Date(eventAt).getTime() + DAYS_AFTER_EVENT * DAY_MS : now.getTime();
  const total = eventAt ? base : base + DAYS_WITHOUT_EVENT * DAY_MS;
  return new Date(total).toISOString();
}

/**
 * `<input type="datetime-local">` value (wall clock in Brasília, UTC-3 all year since 2019) to
 * an ISO instant, and back.
 */
export function localInputToIso(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match.map(Number);
  const time = Date.UTC(year, month - 1, day, hour + 3, minute);
  return Number.isNaN(time) ? null : new Date(time).toISOString().replace(".000Z", "Z");
}

export function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  return new Date(time - 3 * 3_600_000).toISOString().slice(0, 16);
}

// --- Links and ready-made messages ---

export function groupLink(origin: string, slug: string): string {
  return `${origin}/g/${slug}`;
}

export function personalLink(origin: string, slug: string, token: string): string {
  return `${origin}/g/${slug}#p=${token}`;
}

export function inviteMessage(groupName: string, link: string): string {
  return `Bora pro amigo secreto *${groupName}*! Toque no seu nome: ${link}`;
}

export function waMeHref(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
}

export function remindMessage(groupName: string, link: string, names: string[]): string {
  const where = `no amigo secreto *${groupName}*. Leva 5 segundos: ${link}`;
  if (names.length === 1) return `${names[0]}, você ainda não viu quem tirou ${where}`;
  if (names.length > 1) return `${joinNames(names)}, vocês ainda não viram quem tiraram ${where}`;
  return `Quem ainda não viu quem tirou ${where}`;
}

export type WithOrganizer = {
  participants: string[];
  /** Position of the organizer in `participants`, or null when they do not take part. */
  organizerIndex: number | null;
  /** The organizer's name was already in the pasted list, so it was not added twice. */
  matched: boolean;
};

/** The people of a new group, with the organizer in it when they take part ("Eu também participo"). */
export function withOrganizer(names: string[], joinMe: boolean, myName: string): WithOrganizer {
  const name = collapse(myName);
  if (!joinMe || !name || name.length > MAX_NAME) {
    return { participants: names, organizerIndex: null, matched: false };
  }
  const key = nameKey(name);
  const found = names.findIndex((entry) => nameKey(entry) === key);
  if (found >= 0) return { participants: names, organizerIndex: found, matched: true };
  if (names.length >= MAX_PARTICIPANTS) {
    return { participants: names, organizerIndex: null, matched: false };
  }
  return { participants: [name, ...names], organizerIndex: 0, matched: false };
}

export function participantStatus(person: OrganizerParticipant, drawn: boolean): string {
  if (drawn && person.viewed) return "Viu o resultado";
  if (person.claimed) return "Entrou";
  return "Ainda não entrou";
}

/** Names that have not seen the current draw, for "Lembrar quem não viu". */
export function notViewed(group: OrganizerGroup): string[] {
  return group.participants.filter((person) => !person.viewed).map((person) => person.name);
}

// --- Wishes (same rules as the API) ---

export function wishUrlOk(value: string): boolean {
  const raw = value.trim();
  if (!raw) return true;
  if (raw.length > MAX_WISH_URL || /\s/.test(raw)) return false;
  try {
    const parsed = new URL(raw);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}
