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
 * Browser calls for the secret Santa participant page. They go through the public BFF without
 * cookies; the personal token travels in `x-participant-token`, never in the URL.
 */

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

function publicPath(slug: string, ...rest: string[]): string {
  return `/api/public/${["secret-santa", slug, ...rest].map(encodeURIComponent).join("/")}`;
}

function asParticipant(token: string, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("x-participant-token", token);
  return { ...init, headers, credentials: "omit" };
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

export async function claimName(slug: string, participantId: string) {
  const data = await call(publicPath(slug, "claim"), {
    method: "POST",
    credentials: "omit",
    body: JSON.stringify({ participant_id: participantId }),
  });
  return parseClaim(data) ?? unexpected();
}

export async function joinGroup(slug: string, name: string) {
  const data = await call(publicPath(slug, "join"), {
    method: "POST",
    credentials: "omit",
    body: JSON.stringify({ name }),
  });
  return parseClaim(data) ?? unexpected();
}

export async function fetchMe(slug: string, token: string): Promise<SantaMe> {
  return me(await call(publicPath(slug, "me"), asParticipant(token)));
}

export async function markViewed(slug: string, token: string): Promise<SantaMe> {
  return me(await call(publicPath(slug, "me", "viewed"), asParticipant(token, { method: "POST" })));
}

export type WishInput = { title: string; url: string | null; price_cents: number | null };

export async function addWish(slug: string, token: string, wish: WishInput): Promise<SantaWish[]> {
  const data = await call(
    publicPath(slug, "me", "wishes"),
    asParticipant(token, { method: "POST", body: JSON.stringify(wish) }),
  );
  return parseWishes(data);
}

export async function updateWish(
  slug: string,
  token: string,
  wishId: string,
  wish: WishInput,
): Promise<SantaWish[]> {
  const data = await call(
    publicPath(slug, "me", "wishes", wishId),
    asParticipant(token, { method: "PATCH", body: JSON.stringify(wish) }),
  );
  return parseWishes(data);
}

export async function deleteWish(
  slug: string,
  token: string,
  wishId: string,
): Promise<SantaWish[]> {
  const data = await call(
    publicPath(slug, "me", "wishes", wishId),
    asParticipant(token, { method: "DELETE" }),
  );
  return parseWishes(data);
}

export async function saveEmail(slug: string, token: string, email: string): Promise<SantaMe> {
  const data = await call(
    publicPath(slug, "me", "email"),
    asParticipant(token, { method: "PUT", body: JSON.stringify({ email, consent: true }) }),
  );
  return me(data);
}

export async function removeEmail(slug: string, token: string): Promise<SantaMe> {
  return me(
    await call(publicPath(slug, "me", "email"), asParticipant(token, { method: "DELETE" })),
  );
}

export async function unlinkList(slug: string, token: string): Promise<SantaMe> {
  return me(await call(publicPath(slug, "me", "list"), asParticipant(token, { method: "DELETE" })));
}

// --- With a Wishly session (signed-in BFF). A 401 here must not leave the page. ---

export async function fetchOwnLists(): Promise<WishList[]> {
  const data = await call("/api/bff/lists");
  return parseListsPayload(data).filter((list) => list.role === "owner");
}

export async function linkList(slug: string, token: string, listId: string): Promise<SantaMe> {
  const path = `/api/bff/${["secret-santa", slug, "me", "list"].map(encodeURIComponent).join("/")}`;
  const data = await call(path, {
    method: "PUT",
    body: JSON.stringify({ participant_token: token, list_id: listId }),
  });
  return me(data);
}
