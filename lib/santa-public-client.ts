import { parseListsPayload, type WishList } from "./domain";
import { PublicApiError } from "./public-client-api";
import {
  parseClaim,
  parsePublicGroup,
  parseSantaMe,
  parseWishes,
  type PublicGroup,
  type SantaMe,
  type SantaWish,
} from "./secret-santa";

/**
 * Browser calls for the secret Santa participant page. A participant comes in one of two ways:
 * - `token`: through the public BFF without cookies; the personal token travels in
 *   `x-participant-token`, never in the URL.
 * - `account`: the person tied to a Wishly account (the organizer taking part), through the
 *   signed-in BFF with the session cookie and no token.
 * None of these calls sends the person to `/api/auth/clear` on a 401: the page works without a session.
 */
export type SantaAccess = { kind: "token"; token: string } | { kind: "account" };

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
  return ["secret-santa", slug, ...rest].map(encodeURIComponent).join("/");
}

function publicPath(slug: string, ...rest: string[]): string {
  return `/api/public/${segments(slug, rest)}`;
}

/** Path and request options for a call that acts as the participant. */
function asParticipant(
  access: SantaAccess,
  slug: string,
  rest: string[],
  init: RequestInit = {},
): [string, RequestInit] {
  if (access.kind === "account") {
    return [`/api/bff/${segments(slug, rest)}`, { ...init, credentials: "same-origin" }];
  }
  const headers = new Headers(init.headers);
  headers.set("x-participant-token", access.token);
  return [publicPath(slug, ...rest), { ...init, headers, credentials: "omit" }];
}

function unexpected(): never {
  throw new PublicApiError("Resposta inesperada do servidor.", 502);
}

function me(data: unknown): SantaMe {
  return parseSantaMe(data) ?? unexpected();
}

export async function fetchPublicGroup(slug: string): Promise<PublicGroup> {
  return parsePublicGroup(await call(publicPath(slug), { credentials: "omit" })) ?? unexpected();
}

/**
 * Picking a name or joining. `onAccount` (signed in, "Guardar na minha conta Wishly" ticked) goes
 * through the signed-in BFF: the name is tied to the account and no token comes back. Otherwise
 * the public BFF without cookies, which returns the personal token.
 */
function pickPath(
  slug: string,
  action: "claim" | "join",
  onAccount: boolean,
): [string, RequestInit] {
  return onAccount
    ? [`/api/bff/${segments(slug, [action])}`, { credentials: "same-origin" }]
    : [publicPath(slug, action), { credentials: "omit" }];
}

export async function claimName(slug: string, participantId: string, onAccount = false) {
  const [path, init] = pickPath(slug, "claim", onAccount);
  const data = await call(path, {
    ...init,
    method: "POST",
    body: JSON.stringify({ participant_id: participantId }),
  });
  return parseClaim(data) ?? unexpected();
}

export async function joinGroup(slug: string, name: string, onAccount = false) {
  const [path, init] = pickPath(slug, "join", onAccount);
  const data = await call(path, { ...init, method: "POST", body: JSON.stringify({ name }) });
  return parseClaim(data) ?? unexpected();
}

/** "Salvar na minha conta": trades this browser's token for the account. The token stops working. */
export async function linkAccount(slug: string, token: string): Promise<SantaMe> {
  const data = await call(`/api/bff/${segments(slug, ["me", "account"])}`, {
    method: "POST",
    credentials: "same-origin",
    body: JSON.stringify({ participant_token: token }),
  });
  return me(data);
}

/** "Remover da minha conta": the account lets go, and this browser gets a new personal token. */
export async function unlinkAccount(slug: string): Promise<string> {
  const data = await call(`/api/bff/${segments(slug, ["me", "account"])}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  return parseClaim(data)?.token ?? unexpected();
}

export async function fetchMe(slug: string, access: SantaAccess): Promise<SantaMe> {
  return me(await call(...asParticipant(access, slug, ["me"])));
}

/**
 * The part of the signed-in account in this group, or null when it is not tied to anyone there
 * (or there is no session). Used before showing "Quem é você?".
 */
export async function fetchAccountMe(slug: string): Promise<SantaMe | null> {
  try {
    return await fetchMe(slug, { kind: "account" });
  } catch (reason) {
    if (reason instanceof PublicApiError && [401, 403, 404].includes(reason.status)) return null;
    throw reason;
  }
}

export async function markViewed(slug: string, access: SantaAccess): Promise<SantaMe> {
  return me(await call(...asParticipant(access, slug, ["me", "viewed"], { method: "POST" })));
}

export type WishInput = { title: string; url: string | null; price_cents: number | null };

export async function addWish(
  slug: string,
  access: SantaAccess,
  wish: WishInput,
): Promise<SantaWish[]> {
  const init = { method: "POST", body: JSON.stringify(wish) };
  return parseWishes(await call(...asParticipant(access, slug, ["me", "wishes"], init)));
}

export async function updateWish(
  slug: string,
  access: SantaAccess,
  wishId: string,
  wish: WishInput,
): Promise<SantaWish[]> {
  const init = { method: "PATCH", body: JSON.stringify(wish) };
  return parseWishes(await call(...asParticipant(access, slug, ["me", "wishes", wishId], init)));
}

export async function deleteWish(
  slug: string,
  access: SantaAccess,
  wishId: string,
): Promise<SantaWish[]> {
  const init = { method: "DELETE" };
  return parseWishes(await call(...asParticipant(access, slug, ["me", "wishes", wishId], init)));
}

export async function saveEmail(
  slug: string,
  access: SantaAccess,
  email: string,
): Promise<SantaMe> {
  const init = { method: "PUT", body: JSON.stringify({ email, consent: true }) };
  return me(await call(...asParticipant(access, slug, ["me", "email"], init)));
}

export async function removeEmail(slug: string, access: SantaAccess): Promise<SantaMe> {
  return me(await call(...asParticipant(access, slug, ["me", "email"], { method: "DELETE" })));
}

export async function unlinkList(slug: string, access: SantaAccess): Promise<SantaMe> {
  return me(await call(...asParticipant(access, slug, ["me", "list"], { method: "DELETE" })));
}

// --- With a Wishly session (signed-in BFF). ---

export async function fetchOwnLists(): Promise<WishList[]> {
  const data = await call("/api/bff/lists");
  return parseListsPayload(data).filter((list) => list.role === "owner");
}

/** Always through the signed-in BFF: the list must be the account's own. */
export async function linkList(
  slug: string,
  access: SantaAccess,
  listId: string,
): Promise<SantaMe> {
  const data = await call(`/api/bff/${segments(slug, ["me", "list"])}`, {
    method: "PUT",
    body: JSON.stringify({
      participant_token: access.kind === "token" ? access.token : null,
      list_id: listId,
    }),
  });
  return me(data);
}
