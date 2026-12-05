import {
  parseGuestClaim,
  parseGuestInfo,
  parsePublicEvent,
  type GuestAnswer,
  type GuestInfo,
  type PublicEvent,
} from "./custom-events";
import { PublicApiError } from "./public-client-api";

/**
 * Browser calls for the public page of a custom event (`/e/{slug}`). A guest comes in one of two ways:
 * - `token`: through the public BFF without cookies; the personal token travels in `x-guest-token`.
 * - `account`: tied to a Wishly account, through the signed-in BFF with the session and no token.
 * None of these calls sends the person to `/api/auth/clear` on a 401: the page works without a session.
 */
export type GuestAccess = { kind: "token"; token: string } | { kind: "account" };

/** The personal tokens of this browser, one per event slug. Never in a URL. */
export const GUEST_STORAGE_KEY = "wishly_event_guest_v1";
const SAFE_VALUE = /^[A-Za-z0-9_-]{1,200}$/;

type TokenStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function readAll(storage: TokenStorage): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(GUEST_STORAGE_KEY) ?? "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        (entry): entry is [string, string] =>
          SAFE_VALUE.test(entry[0]) && typeof entry[1] === "string" && SAFE_VALUE.test(entry[1]),
      ),
    );
  } catch {
    return {};
  }
}

function writeAll(storage: TokenStorage, value: Record<string, string>) {
  try {
    if (Object.keys(value).length === 0) storage.removeItem(GUEST_STORAGE_KEY);
    else storage.setItem(GUEST_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Private mode or a full quota: the answer is saved, only coming back to it is lost.
  }
}

export function readGuestToken(storage: TokenStorage, slug: string): string | null {
  return readAll(storage)[slug] ?? null;
}

export function writeGuestToken(storage: TokenStorage, slug: string, token: string) {
  if (!SAFE_VALUE.test(slug) || !SAFE_VALUE.test(token)) return;
  writeAll(storage, { ...readAll(storage), [slug]: token });
}

export function removeGuestToken(storage: TokenStorage, slug: string) {
  const all = readAll(storage);
  delete all[slug];
  writeAll(storage, all);
}

/** Where this browser's reservation claims of an event's items are kept (`lib/public-claims.ts`). */
export function claimsKey(slug: string): string {
  return `event-${slug}`;
}

async function call(path: string, init?: RequestInit): Promise<unknown> {
  const headers = new Headers(init?.headers);
  headers.set("accept", "application/json");
  if (init?.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  const response = await fetch(path, { ...init, headers });
  if (response.status === 204) return null;
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const message =
      typeof record.detail === "string"
        ? record.detail
        : typeof record.message === "string"
          ? record.message
          : "Não foi possível concluir agora.";
    throw new PublicApiError(message, response.status);
  }
  return data;
}

function segments(slug: string, rest: string[]): string {
  return ["event-pages", slug, ...rest].map(encodeURIComponent).join("/");
}

function publicPath(slug: string, ...rest: string[]): string {
  return `/api/public/${segments(slug, rest)}`;
}

function asGuest(
  access: GuestAccess,
  slug: string,
  rest: string[],
  init: RequestInit = {},
): [string, RequestInit] {
  if (access.kind === "account") {
    return [`/api/bff/${segments(slug, rest)}`, { ...init, credentials: "same-origin" }];
  }
  const headers = new Headers(init.headers);
  headers.set("x-guest-token", access.token);
  return [publicPath(slug, ...rest), { ...init, headers, credentials: "omit" }];
}

function unexpected(): never {
  throw new PublicApiError("Resposta inesperada do servidor.", 502);
}

export async function fetchPublicEvent(
  slug: string,
  claims: Record<string, string> = {},
): Promise<PublicEvent> {
  const header = Object.entries(claims)
    .map(([itemId, token]) => `${itemId}:${token}`)
    .join(",");
  const headers = header ? { "x-claims": header } : undefined;
  return (
    parsePublicEvent(await call(publicPath(slug), { credentials: "omit", headers })) ?? unexpected()
  );
}

export type AnswerInput = { name: string; answer: GuestAnswer; message: string | null };

/**
 * Answering. `onAccount` (signed in, "Guardar na minha conta Wishly" ticked) goes through the
 * signed-in BFF and gets no token; otherwise the public BFF without cookies returns one.
 */
export async function answerEvent(slug: string, input: AnswerInput, onAccount: boolean) {
  const [path, init] = onAccount
    ? [`/api/bff/${segments(slug, ["guests"])}`, { credentials: "same-origin" as const }]
    : [publicPath(slug, "guests"), { credentials: "omit" as const }];
  const data = await call(path, { ...init, method: "POST", body: JSON.stringify(input) });
  return parseGuestClaim(data) ?? unexpected();
}

export async function fetchMyAnswer(slug: string, access: GuestAccess): Promise<GuestInfo> {
  return parseGuestInfo(await call(...asGuest(access, slug, ["me"]))) ?? unexpected();
}

/** The answer of the signed-in account on this page, or null when it has none (or no session). */
export async function fetchAccountAnswer(slug: string): Promise<GuestInfo | null> {
  try {
    return await fetchMyAnswer(slug, { kind: "account" });
  } catch (reason) {
    if (reason instanceof PublicApiError && [401, 403, 404].includes(reason.status)) return null;
    throw reason;
  }
}

export async function changeAnswer(
  slug: string,
  access: GuestAccess,
  changes: Partial<AnswerInput>,
): Promise<GuestInfo> {
  const init = { method: "PATCH", body: JSON.stringify(changes) };
  return parseGuestInfo(await call(...asGuest(access, slug, ["me"], init))) ?? unexpected();
}

export async function removeAnswer(slug: string, access: GuestAccess): Promise<void> {
  await call(...asGuest(access, slug, ["me"], { method: "DELETE" }));
}

/** "Salvar na minha conta": trades this browser's token for the account. */
export async function tieAnswer(slug: string, token: string): Promise<GuestInfo> {
  const data = await call(`/api/bff/${segments(slug, ["me", "account"])}`, {
    method: "POST",
    credentials: "same-origin",
    body: JSON.stringify({ guest_token: token }),
  });
  return parseGuestInfo(data) ?? unexpected();
}

export async function reserveEventItem(
  slug: string,
  itemId: string,
  name: string | null,
): Promise<string> {
  const data = await call(publicPath(slug, "items", itemId, "reservation"), {
    method: "POST",
    credentials: "omit",
    body: JSON.stringify({ name }),
  });
  const token =
    data && typeof data === "object" ? (data as Record<string, unknown>).claim_token : null;
  return typeof token === "string" ? token : unexpected();
}

export async function releaseEventItem(slug: string, itemId: string, claim: string): Promise<void> {
  await call(publicPath(slug, "items", itemId, "reservation"), {
    method: "DELETE",
    credentials: "omit",
    headers: { "x-claim-token": claim },
  });
}
