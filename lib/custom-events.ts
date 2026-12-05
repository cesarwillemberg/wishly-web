import { buyHref } from "./domain.ts";
import { parseUserPrice } from "./money.ts";
import type { PixKeyType } from "./pix.ts";
import { MAX_PIX_CITY, MAX_PIX_NAME } from "./pix.ts";
import { localInputToIso } from "./secret-santa.ts";

/**
 * Custom events (chá de bebê, aniversário, vaquinha, ajuda, doação, outro): types, response parsers
 * and the form rules, the same ones `app/custom_event_rules.py` and `app/event_kinds/` apply.
 */

export type CustomKind = "cha_de_bebe" | "aniversario" | "vaquinha" | "ajuda" | "doacao" | "outro";

export const CUSTOM_KINDS: readonly CustomKind[] = [
  "cha_de_bebe",
  "aniversario",
  "vaquinha",
  "ajuda",
  "doacao",
  "outro",
];

export function customKindOf(value: unknown): CustomKind | null {
  return typeof value === "string" && (CUSTOM_KINDS as readonly string[]).includes(value)
    ? (value as CustomKind)
    : null;
}

export type GuestAnswer = "going" | "maybe" | "not_going";

export const ANSWERS: readonly { id: GuestAnswer; label: string }[] = [
  { id: "going", label: "Vou" },
  { id: "maybe", label: "Talvez" },
  { id: "not_going", label: "Não vou" },
];

export function answerLabel(answer: GuestAnswer): string {
  return ANSWERS.find((entry) => entry.id === answer)?.label ?? "Vou";
}

export const MAX_TITLE = 80;
export const MAX_LABEL = 40;
export const MAX_LOCATION = 160;
export const MAX_DESCRIPTION = 2000;
export const MAX_GUEST_NAME = 60;
export const MAX_MESSAGE = 500;
const MAX_CENTS = 100_000_000;
const DAY_MS = 86_400_000;
export const DRAFT_DAYS = 30;
export const DAYS_AFTER_EVENT = 180;
export const DAYS_WITHOUT_EVENT = 365;

/** Every kind's own fields; each kind uses only some (see `KIND_INFO`). */
export type KindFields = {
  babyName: string | null;
  babySex: string | null;
  personName: string | null;
  turningAge: number | null;
  goalText: string | null;
  goalCents: number | null;
  raisedCents: number | null;
  beneficiary: string | null;
  reason: string | null;
  cause: string | null;
  dropOff: string | null;
};

export type FieldName = keyof KindFields;

const SNAKE: Record<FieldName, string> = {
  babyName: "baby_name",
  babySex: "baby_sex",
  personName: "person_name",
  turningAge: "turning_age",
  goalText: "goal_text",
  goalCents: "goal_cents",
  raisedCents: "raised_cents",
  beneficiary: "beneficiary",
  reason: "reason",
  cause: "cause",
  dropOff: "drop_off",
};

export type FieldSpec = {
  name: FieldName;
  label: string;
  type: "text" | "textarea" | "money" | "age" | "sex";
  required: boolean;
  max?: number;
  placeholder?: string;
  hint?: string;
  /** Shown when the field is empty and required. */
  missing?: string;
};

export type KindInfo = {
  label: string;
  /** The page shows the Pix and asks for it before saving. */
  pixRequired: boolean;
  /** Has a goal and a raised amount marked by hand. */
  hasGoal: boolean;
  /** "Outro": the organizer names the kind. */
  needsLabel: boolean;
  /** What the date means for this kind. */
  dateLabel: string;
  titlePlaceholder: string;
  fields: FieldSpec[];
};

const GOAL: FieldSpec = {
  name: "goalCents",
  label: "Meta",
  type: "money",
  required: false,
  placeholder: "R$ 1.000",
};

export const KIND_INFO: Record<CustomKind, KindInfo> = {
  cha_de_bebe: {
    label: "Chá de bebê",
    pixRequired: false,
    hasGoal: false,
    needsLabel: false,
    dateLabel: "Data do chá",
    titlePlaceholder: "Chá da Lia",
    fields: [
      {
        name: "babyName",
        label: "Nome do bebê",
        type: "text",
        required: false,
        max: MAX_GUEST_NAME,
      },
      { name: "babySex", label: "É menino ou menina?", type: "sex", required: false },
    ],
  },
  aniversario: {
    label: "Aniversário",
    pixRequired: false,
    hasGoal: false,
    needsLabel: false,
    dateLabel: "Data da festa",
    titlePlaceholder: "Aniversário da Ana",
    fields: [
      {
        name: "personName",
        label: "Quem faz aniversário",
        type: "text",
        required: true,
        max: MAX_GUEST_NAME,
        missing: "Informe quem faz aniversário.",
      },
      { name: "turningAge", label: "Idade que vai completar", type: "age", required: false },
    ],
  },
  vaquinha: {
    label: "Vaquinha",
    pixRequired: true,
    hasGoal: true,
    needsLabel: false,
    dateLabel: "Prazo",
    titlePlaceholder: "Bicicleta do Pedro",
    fields: [
      {
        name: "goalText",
        label: "Para que é a vaquinha",
        type: "text",
        required: true,
        max: MAX_LOCATION,
        placeholder: "Comprar uma bicicleta de presente",
        missing: "Diga para que é a vaquinha.",
      },
      { ...GOAL, required: true, missing: "Informe a meta." },
    ],
  },
  ajuda: {
    label: "Ajuda",
    pixRequired: true,
    hasGoal: true,
    needsLabel: false,
    dateLabel: "Até quando",
    titlePlaceholder: "Ajuda para a família Souza",
    fields: [
      {
        name: "beneficiary",
        label: "Para quem é a ajuda",
        type: "text",
        required: true,
        max: MAX_GUEST_NAME,
        missing: "Diga para quem é a ajuda.",
      },
      {
        name: "reason",
        label: "Motivo",
        type: "textarea",
        required: true,
        max: 500,
        missing: "Conte o motivo do pedido de ajuda.",
      },
      GOAL,
    ],
  },
  doacao: {
    label: "Doação",
    pixRequired: false,
    hasGoal: true,
    needsLabel: false,
    dateLabel: "Até quando",
    titlePlaceholder: "Campanha do agasalho",
    fields: [
      {
        name: "cause",
        label: "Causa",
        type: "text",
        required: true,
        max: MAX_LOCATION,
        missing: "Diga qual é a causa.",
      },
      {
        name: "dropOff",
        label: "Onde entregar os itens",
        type: "text",
        required: false,
        max: MAX_LOCATION,
      },
      GOAL,
    ],
  },
  outro: {
    label: "Outro",
    pixRequired: false,
    hasGoal: false,
    needsLabel: true,
    dateLabel: "Data do evento",
    titlePlaceholder: "Formatura da turma",
    fields: [],
  },
};

export const BABY_SEXES = [
  { id: "menino", label: "Menino" },
  { id: "menina", label: "Menina" },
  { id: "surpresa", label: "Surpresa" },
] as const;

export function babySexLabel(value: string | null): string | null {
  return BABY_SEXES.find((entry) => entry.id === value)?.label ?? null;
}

// --- Responses ---

export type PixInfo = { key: string; keyType: PixKeyType; name: string; city: string };
export type GuestCounts = { going: number; maybe: number; notGoing: number };
export type EventStatus = "draft" | "published" | "closed";

export type OrganizerGuest = {
  id: string;
  name: string;
  answer: GuestAnswer;
  message: string | null;
  messageAt: string | null;
  createdAt: string;
  hasAccount: boolean;
};

export type OrganizerEvent = {
  id: string;
  kind: CustomKind;
  kindLabel: string;
  customLabel: string | null;
  title: string;
  startsAt: string | null;
  location: string | null;
  description: string | null;
  details: KindFields;
  slug: string;
  status: EventStatus;
  statusLabel: string;
  publishedAt: string | null;
  closedAt: string | null;
  deleteAfter: string;
  createdAt: string;
  list: { id: string; name: string; itemCount: number } | null;
  showGuests: boolean;
  showMessages: boolean;
  emailDigest: boolean;
  pix: PixInfo | null;
  writable: boolean;
  canPublish: boolean;
  passUntil: string | null;
  counts: GuestCounts;
  guests: OrganizerGuest[];
};

export type EventItem = {
  id: string;
  name: string;
  href: string | null;
  price: number | null;
  currency: string | null;
  image: string | null;
  note: string | null;
  quantity: number | null;
  reserved: boolean;
  mine: boolean;
  reservedLabel: string | null;
};

export type PublicEvent = {
  slug: string;
  kind: CustomKind;
  kindLabel: string;
  customLabel: string | null;
  title: string;
  startsAt: string | null;
  location: string | null;
  description: string | null;
  details: KindFields;
  organizerName: string | null;
  pix: PixInfo | null;
  closed: boolean;
  counts: GuestCounts | null;
  guests: { name: string; answer: "going" | "maybe" }[] | null;
  messages: { name: string; message: string; at: string }[] | null;
  list: { name: string; reservationsEnabled: boolean; items: EventItem[] } | null;
  deleteAfter: string;
};

export type GuestInfo = {
  id: string;
  name: string;
  answer: GuestAnswer;
  message: string | null;
  viaAccount: boolean;
};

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

function answerOf(value: unknown): GuestAnswer | null {
  return value === "going" || value === "maybe" || value === "not_going" ? value : null;
}

const PIX_TYPES: readonly PixKeyType[] = ["cpf", "cnpj", "email", "phone", "random"];

function parsePix(value: unknown): PixInfo | null {
  const raw = record(value);
  const key = str(raw?.key);
  const keyType = str(raw?.key_type);
  if (!raw || !key || !keyType || !(PIX_TYPES as readonly string[]).includes(keyType)) return null;
  return {
    key,
    keyType: keyType as PixKeyType,
    name: str(raw.name) ?? "",
    city: str(raw.city) ?? "",
  };
}

function parseDetails(value: unknown): KindFields {
  const raw = record(value) ?? {};
  return {
    babyName: str(raw.baby_name),
    babySex: str(raw.baby_sex),
    personName: str(raw.person_name),
    turningAge: num(raw.turning_age),
    goalText: str(raw.goal_text),
    goalCents: num(raw.goal_cents),
    raisedCents: num(raw.raised_cents),
    beneficiary: str(raw.beneficiary),
    reason: str(raw.reason),
    cause: str(raw.cause),
    dropOff: str(raw.drop_off),
  };
}

function parseCounts(value: unknown): GuestCounts {
  const raw = record(value) ?? {};
  return {
    going: num(raw.going) ?? 0,
    maybe: num(raw.maybe) ?? 0,
    notGoing: num(raw.not_going) ?? 0,
  };
}

function status(value: unknown): EventStatus {
  return value === "published" || value === "closed" ? value : "draft";
}

export function parseOrganizerEvent(value: unknown): OrganizerEvent | null {
  const raw = record(value);
  const id = str(raw?.id);
  const kind = customKindOf(raw?.kind);
  const slug = str(raw?.slug);
  const title = str(raw?.title);
  if (!raw || !id || !kind || !slug || title === null) return null;
  const list = record(raw.list);
  const listId = str(list?.id);
  const guests = Array.isArray(raw.guests) ? raw.guests : [];
  return {
    id,
    kind,
    kindLabel: str(raw.kind_label) ?? KIND_INFO[kind].label,
    customLabel: str(raw.custom_label),
    title,
    startsAt: str(raw.starts_at),
    location: str(raw.location),
    description: str(raw.description),
    details: parseDetails(raw.details),
    slug,
    status: status(raw.status),
    statusLabel: str(raw.status_label) ?? "",
    publishedAt: str(raw.published_at),
    closedAt: str(raw.closed_at),
    deleteAfter: str(raw.delete_after) ?? "",
    createdAt: str(raw.created_at) ?? "",
    list:
      list && listId
        ? { id: listId, name: str(list.name) ?? "", itemCount: num(list.item_count) ?? 0 }
        : null,
    showGuests: raw.show_guests === true,
    showMessages: raw.show_messages === true,
    emailDigest: raw.email_digest !== false,
    pix: parsePix(raw.pix),
    writable: raw.writable !== false,
    canPublish: raw.can_publish === true,
    passUntil: str(raw.pass_until),
    counts: parseCounts(raw.counts),
    guests: guests.flatMap((entry): OrganizerGuest[] => {
      const guest = record(entry);
      const guestId = str(guest?.id);
      const answer = answerOf(guest?.answer);
      if (!guest || !guestId || !answer) return [];
      return [
        {
          id: guestId,
          name: str(guest.name) ?? "",
          answer,
          message: str(guest.message),
          messageAt: str(guest.message_at),
          createdAt: str(guest.created_at) ?? "",
          hasAccount: guest.has_account === true,
        },
      ];
    }),
  };
}

function parseItem(value: unknown): EventItem | null {
  const raw = record(value);
  const id = str(raw?.id);
  if (!raw || !id) return null;
  return {
    id,
    name: str(raw.name) ?? "",
    href: buyHref(raw.buy_url, raw.url),
    price: num(raw.price),
    currency: str(raw.currency),
    image: eventImageSrc(str(raw.image)),
    note: str(raw.note),
    quantity: num(raw.quantity),
    reserved: raw.reserved === true,
    mine: raw.mine === true,
    reservedLabel: str(raw.reserved_label),
  };
}

export function parsePublicEvent(value: unknown): PublicEvent | null {
  const raw = record(value);
  const slug = str(raw?.slug);
  const kind = customKindOf(raw?.kind);
  const title = str(raw?.title);
  if (!raw || !slug || !kind || title === null) return null;
  const list = record(raw.list);
  return {
    slug,
    kind,
    kindLabel: str(raw.kind_label) ?? KIND_INFO[kind].label,
    customLabel: str(raw.custom_label),
    title,
    startsAt: str(raw.starts_at),
    location: str(raw.location),
    description: str(raw.description),
    details: parseDetails(raw.details),
    organizerName: str(raw.organizer_name),
    pix: parsePix(raw.pix),
    closed: raw.closed === true,
    counts: record(raw.counts) ? parseCounts(raw.counts) : null,
    guests: Array.isArray(raw.guests)
      ? raw.guests.flatMap((entry) => {
          const guest = record(entry);
          const answer = guest?.answer;
          if (!guest || (answer !== "going" && answer !== "maybe")) return [];
          return [{ name: str(guest.name) ?? "", answer }];
        })
      : null,
    messages: Array.isArray(raw.messages)
      ? raw.messages.flatMap((entry) => {
          const message = record(entry);
          const text = str(message?.message);
          if (!message || !text) return [];
          return [{ name: str(message.name) ?? "", message: text, at: str(message.at) ?? "" }];
        })
      : null,
    list: list
      ? {
          name: str(list.name) ?? "",
          reservationsEnabled: list.reservations_enabled !== false,
          items: (Array.isArray(list.items) ? list.items : [])
            .map(parseItem)
            .filter((item): item is EventItem => item !== null),
        }
      : null,
    deleteAfter: str(raw.delete_after) ?? "",
  };
}

export function parseGuestInfo(value: unknown): GuestInfo | null {
  const raw = record(value);
  const id = str(raw?.id);
  const answer = answerOf(raw?.answer);
  if (!raw || !id || !answer) return null;
  return {
    id,
    name: str(raw.name) ?? "",
    answer,
    message: str(raw.message),
    viaAccount: raw.via_account === true,
  };
}

export function parseGuestClaim(value: unknown): { token: string | null; guest: GuestInfo } | null {
  const raw = record(value);
  const guest = parseGuestInfo(raw?.guest);
  if (!raw || !guest) return null;
  const token = str(raw.token);
  return { token: token && /^[A-Za-z0-9_-]{1,200}$/.test(token) ? token : null, guest };
}

/**
 * An API photo path of an event item (`/api/event-pages/{slug}/items/{id}/image?v=`) as the public
 * BFF path. Anything else is dropped.
 */
export function eventImageSrc(apiPath: string | null): string | null {
  if (!apiPath) return null;
  const match =
    /^\/api\/(event-pages\/[1-9A-HJ-NP-Za-km-z]{12}\/items\/[A-Za-z0-9_-]+\/image)(?:\?v=([A-Za-z0-9]{1,64}))?$/.exec(
      apiPath,
    );
  if (!match) return null;
  return `/api/public/${match[1]}${match[2] ? `?v=${match[2]}` : ""}`;
}

// --- Display ---

/** "Chá de bebê", or the name the organizer gave an "Outro". */
export function eventKindLabel(event: { kind: CustomKind; customLabel: string | null }): string {
  return event.customLabel?.trim() || KIND_INFO[event.kind].label;
}

export function eventPagePath(slug: string): string {
  return `/e/${slug}`;
}

/** 0 to 1, for the progress bar of a goal. */
export function goalRatio(raised: number | null, goal: number | null): number {
  if (!goal || goal <= 0) return 0;
  return Math.min(1, Math.max(0, (raised ?? 0) / goal));
}

export function deleteNoticeFor(event: {
  status: EventStatus;
  startsAt: string | null;
  deleteAfter: string;
}): string {
  const when = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(event.deleteAfter));
  if (event.status === "draft") {
    return `Este rascunho será apagado em ${when} se não for publicado (${DRAFT_DAYS} dias depois da criação).`;
  }
  const reason = event.startsAt
    ? `${DAYS_AFTER_EVENT} dias depois da data`
    : `um ano depois de publicado`;
  return `Este evento, as respostas e os recados serão apagados em ${when} (${reason}).`;
}

export function inviteText(title: string, link: string): string {
  return `Você está convidado para *${title}*! Confirme a presença e veja a lista: ${link}`;
}

// --- The form ---

export type ListMode = "none" | "link" | "new";

export type EventForm = {
  title: string;
  customLabel: string;
  startsLocal: string;
  location: string;
  description: string;
  fields: Partial<Record<FieldName, string>>;
  pixKey: string;
  pixName: string;
  pixCity: string;
  showGuests: boolean;
  showMessages: boolean;
  emailDigest: boolean;
  listMode: ListMode;
  listId: string;
};

export const EMPTY_FORM: EventForm = {
  title: "",
  customLabel: "",
  startsLocal: "",
  location: "",
  description: "",
  fields: {},
  pixKey: "",
  pixName: "",
  pixCity: "",
  showGuests: false,
  showMessages: false,
  emailDigest: true,
  listMode: "none",
  listId: "",
};

function collapse(value: string): string {
  return value.split(/\s+/).filter(Boolean).join(" ");
}

function cents(value: string): number | null | "bad" {
  if (!value.trim()) return null;
  const parsed = parseUserPrice(value);
  if (parsed === null || parsed <= 0 || parsed * 100 > MAX_CENTS) return "bad";
  return Math.round(parsed * 100);
}

function centsText(value: number | null): string {
  if (value === null) return "";
  const reais = Math.floor(value / 100);
  const rest = value % 100;
  return rest ? `${reais},${String(rest).padStart(2, "0")}` : String(reais);
}

export type FormResult =
  { ok: true; body: Record<string, unknown> } | { ok: false; errors: Record<string, string> };

/** The form checked like the API checks it, and the JSON body for `POST`/`PATCH /api/events`. */
export function eventFormBody(
  kind: CustomKind,
  form: EventForm,
  now: Date = new Date(),
): FormResult {
  const info = KIND_INFO[kind];
  const errors: Record<string, string> = {};
  const title = collapse(form.title);
  if (!title) errors.title = "Dê um nome ao evento.";
  else if (title.length > MAX_TITLE) errors.title = `Use até ${MAX_TITLE} caracteres.`;
  const label = collapse(form.customLabel);
  if (info.needsLabel && !label) errors.customLabel = "Diga que tipo de evento é este.";
  else if (label.length > MAX_LABEL) errors.customLabel = `Use até ${MAX_LABEL} caracteres.`;
  const startsAt = form.startsLocal ? localInputToIso(form.startsLocal) : null;
  if (form.startsLocal && !startsAt) errors.startsAt = "Informe uma data válida.";
  else if (startsAt && new Date(startsAt).getTime() < now.getTime() - DAY_MS) {
    errors.startsAt = "A data do evento já passou.";
  }
  const location = collapse(form.location);
  if (location.length > MAX_LOCATION) errors.location = `Use até ${MAX_LOCATION} caracteres.`;
  const description = form.description.trim();
  if (description.length > MAX_DESCRIPTION) {
    errors.description = `Use até ${MAX_DESCRIPTION} caracteres.`;
  }
  const details: Record<string, unknown> = {};
  for (const spec of info.fields) {
    const raw = form.fields[spec.name] ?? "";
    const key = SNAKE[spec.name];
    if (spec.type === "money") {
      const value = cents(raw);
      if (value === "bad") errors[spec.name] = "Informe um valor como 500 ou 499,90.";
      else if (value === null && spec.required)
        errors[spec.name] = spec.missing ?? "Informe a meta.";
      else details[key] = value;
      continue;
    }
    if (spec.type === "age") {
      const text = raw.trim();
      const age = text ? Number(text) : null;
      if (age !== null && (!Number.isInteger(age) || age < 0 || age > 130)) {
        errors[spec.name] = "Informe uma idade entre 0 e 130.";
      } else details[key] = age;
      continue;
    }
    const text = spec.type === "textarea" ? raw.trim() : collapse(raw);
    if (!text && spec.required) errors[spec.name] = spec.missing ?? "Preencha este campo.";
    else if (spec.max && text.length > spec.max)
      errors[spec.name] = `Use até ${spec.max} caracteres.`;
    else details[key] = text || null;
  }
  if (info.hasGoal)
    details.raised_cents = (() => {
      const value = cents(form.fields.raisedCents ?? "");
      if (value === "bad") {
        errors.raisedCents = "Informe um valor como 150 ou 149,90.";
        return 0;
      }
      return value ?? 0;
    })();
  const pixKey = form.pixKey.trim();
  const pixName = collapse(form.pixName);
  const pixCity = collapse(form.pixCity);
  if (!pixKey && info.pixRequired)
    errors.pixKey = "Informe a chave Pix para receber as contribuições.";
  if (pixKey) {
    if (!pixName) errors.pixName = "Informe o nome de quem recebe o Pix.";
    else if (pixName.length > MAX_PIX_NAME) errors.pixName = `Use até ${MAX_PIX_NAME} caracteres.`;
    if (!pixCity) errors.pixCity = "Informe a cidade de quem recebe o Pix.";
    else if (pixCity.length > MAX_PIX_CITY) errors.pixCity = `Use até ${MAX_PIX_CITY} caracteres.`;
  }
  if (form.listMode === "link" && !form.listId) errors.listId = "Escolha uma lista.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    body: {
      title,
      custom_label: info.needsLabel ? label : null,
      starts_at: startsAt,
      location: location || null,
      description: description || null,
      details,
      pix_key: pixKey || null,
      pix_name: pixKey ? pixName : null,
      pix_city: pixKey ? pixCity : null,
      show_guests: form.showGuests,
      show_messages: form.showMessages,
      email_digest: form.emailDigest,
    },
  };
}

/** The form filled with a saved event, for "Editar". */
export function formFromEvent(
  event: OrganizerEvent,
  isoToLocal: (iso: string | null) => string,
): EventForm {
  const fields: Partial<Record<FieldName, string>> = {};
  for (const spec of KIND_INFO[event.kind].fields) {
    const value = event.details[spec.name];
    fields[spec.name] =
      spec.type === "money"
        ? centsText(typeof value === "number" ? value : null)
        : value === null || value === undefined
          ? ""
          : String(value);
  }
  if (KIND_INFO[event.kind].hasGoal) fields.raisedCents = centsText(event.details.raisedCents);
  return {
    ...EMPTY_FORM,
    title: event.title,
    customLabel: event.customLabel ?? "",
    startsLocal: isoToLocal(event.startsAt),
    location: event.location ?? "",
    description: event.description ?? "",
    fields,
    pixKey: event.pix?.key ?? "",
    pixName: event.pix?.name ?? "",
    pixCity: event.pix?.city ?? "",
    showGuests: event.showGuests,
    showMessages: event.showMessages,
    emailDigest: event.emailDigest,
  };
}
