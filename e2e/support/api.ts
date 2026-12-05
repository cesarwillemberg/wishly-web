import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { PRIVACY_VERSION, TERMS_VERSION } from "../../lib/legal.ts";
import { API_DIR, API_PYTHON, API_URL, OUTBOX_DIR, SEED_SCRIPT, apiEnv } from "./env";

export const PASSWORD = "SenhaForte123!";

export type TestUser = { id: string; email: string; name: string; token: string };
export type SeedItem = {
  name: string;
  price?: number | null;
  status?: string;
  priority?: string;
};
export type SeededItem = { id: string; name: string };

export function unique(prefix: string): string {
  return `${prefix}-${randomBytes(4).toString("hex")}`;
}

export async function api<T = unknown>(
  token: string | null,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<{ status: number; data: T }> {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      accept: "application/json",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data: data as T };
}

export type Mail = { to: string; kind: string; subject: string; text: string; html: string };

/** The e-mails the API wrote instead of sending (WISHLY_MAIL_OUTBOX), oldest first. */
export function mails(to?: string, kind?: string): Mail[] {
  let files: string[];
  try {
    files = readdirSync(OUTBOX_DIR)
      .filter((name) => name.endsWith(".json"))
      .sort();
  } catch {
    return [];
  }
  return files
    .map((name) => JSON.parse(readFileSync(path.join(OUTBOX_DIR, name), "utf8")) as Mail)
    .filter((mail) => (!to || mail.to === to) && (!kind || mail.kind === kind));
}

export function lastCode(to: string, kind = "signup-code"): string {
  const sent = mails(to, kind);
  const match = /Seu código: (\d{6})/.exec(sent.at(-1)?.text ?? "");
  if (!match) throw new Error(`no ${kind} mail for ${to}`);
  return match[1]!;
}

export function lastLink(to: string, kind = "password-reset"): string {
  const match = /https?:\/\/\S+/.exec(mails(to, kind).at(-1)?.text ?? "");
  if (!match) throw new Error(`no ${kind} mail for ${to}`);
  return match[0];
}

/** A random CPF with valid check digits, so every test account has its own. */
export function newCpf(): string {
  const digits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  for (const size of [9, 10]) {
    const total = digits.reduce((sum, digit, index) => sum + digit * (size + 1 - index), 0);
    digits.push(((total * 10) % 11) % 10);
  }
  const cpf = digits.join("");
  return cpf === cpf[0]!.repeat(11) ? newCpf() : cpf;
}

/** The body of a complete Brazilian sign-up, ready for POST /api/auth/register. */
export function signupBody(
  email: string,
  fullName: string,
  overrides: Record<string, unknown> = {},
) {
  return {
    email,
    password: PASSWORD,
    full_name: fullName,
    birth_date: "1990-05-17",
    gender: "feminino",
    cpf: newCpf(),
    country: "BR",
    postal_code: "01001000",
    state: "SP",
    city: "São Paulo",
    district: "Sé",
    street: "Praça da Sé",
    number: "100",
    complement: null,
    accept_terms: true,
    accept_privacy: true,
    terms_version: TERMS_VERSION,
    privacy_version: PRIVACY_VERSION,
    ...overrides,
  };
}

/** Signs up and confirms, like a person would: the code comes from the e-mail the API wrote. */
export async function registerUser(label = "pessoa", name?: string): Promise<TestUser> {
  const email = `${unique(label)}@example.com`;
  const displayName = name ?? label;
  const signup = await api<{ pending_token: string }>(
    null,
    "POST",
    "/api/auth/register",
    signupBody(email, `${displayName} Teste`),
  );
  if (signup.status !== 201)
    throw new Error(`register failed: ${signup.status} ${JSON.stringify(signup.data)}`);
  const verified = await api<{ token: string; user: { id: string } }>(
    signup.data.pending_token,
    "POST",
    "/api/auth/verify",
    { code: lastCode(email), remember: true },
  );
  if (verified.status !== 200)
    throw new Error(`verify failed: ${verified.status} ${JSON.stringify(verified.data)}`);
  const { token, user } = verified.data;
  await api(token, "PATCH", "/api/me", { display_name: displayName });
  return { id: user.id, email, name: displayName, token };
}

/** Someone who signed up and has not typed the code yet. */
export async function signUpPending(label = "pendente", overrides: Record<string, unknown> = {}) {
  const email = `${unique(label)}@example.com`;
  const { status, data } = await api<{ pending_token: string }>(
    null,
    "POST",
    "/api/auth/register",
    signupBody(email, "Pessoa Pendente", overrides),
  );
  if (status !== 201) throw new Error(`register failed: ${status} ${JSON.stringify(data)}`);
  // The token's subject is the account id, which the seeding helpers need.
  const id = (
    JSON.parse(Buffer.from(data.pending_token.split(".")[1]!, "base64url").toString()) as {
      sub: string;
    }
  ).sub;
  return { id, email, pendingToken: data.pending_token };
}

/** An account from before the sign-up asked for CPF and address: it can sign in, its profile is empty. */
export async function registerLegacyUser(label = "antiga", name?: string): Promise<TestUser> {
  const email = `${unique(label)}@example.com`;
  const displayName = name ?? label;
  const { id } = seed<{ id: string }>("legacy_user", {
    email,
    password: PASSWORD,
    name: displayName,
  });
  const login = await api<{ token: string }>(null, "POST", "/api/auth/login", {
    email,
    password: PASSWORD,
  });
  if (login.status !== 200) throw new Error(`login failed: ${login.status}`);
  return { id, email, name: displayName, token: login.data.token };
}

/** Lets a re-send through at once: the API paces codes one a minute. */
export function ageCodes(userId: string, seconds = 120) {
  seed("age_codes", { user_id: userId, seconds });
}

export function expireCodes(userId: string) {
  seed("expire_codes", { user_id: userId, expired: new Date(Date.now() - 60_000).toISOString() });
}
type ListPayload = {
  id: string;
  name: string;
  share_token?: string | null;
  short_code?: string | null;
  invite_editor_url?: string | null;
  invite_viewer_url?: string | null;
};

export async function createList(user: TestUser, name: string): Promise<ListPayload> {
  const { status, data } = await api<ListPayload>(user.token, "POST", "/api/lists", { name });
  if (status !== 201) throw new Error(`create list failed: ${status} ${JSON.stringify(data)}`);
  return data;
}

export async function shareList(user: TestUser, listId: string): Promise<ListPayload> {
  const { data } = await api<ListPayload>(user.token, "POST", `/api/lists/${listId}/share`);
  return data;
}

export async function addMember(
  owner: TestUser,
  listId: string,
  member: TestUser,
  role: "editor" | "viewer",
) {
  const { status, data } = await api(owner.token, "POST", `/api/lists/${listId}/members`, {
    email: member.email,
    role,
  });
  if (status !== 200) throw new Error(`add member failed: ${status} ${JSON.stringify(data)}`);
}

export async function roleInviteCode(
  owner: TestUser,
  listId: string,
  role: "editor" | "viewer",
): Promise<string> {
  const { data } = await api<ListPayload>(
    owner.token,
    "POST",
    `/api/lists/${listId}/invites/${role}`,
  );
  const url = role === "editor" ? data.invite_editor_url : data.invite_viewer_url;
  const code = url?.split("/c/")[1];
  if (!code) throw new Error(`no invite code in ${JSON.stringify(data)}`);
  return code;
}

function seed<T>(operation: string, payload: unknown): T {
  const output = execFileSync(API_PYTHON, [SEED_SCRIPT, operation, JSON.stringify(payload)], {
    cwd: API_DIR,
    env: { ...process.env, ...apiEnv() },
    encoding: "utf8",
  });
  return JSON.parse(output.trim().split("\n").at(-1) ?? "null") as T;
}

export function seedItems(listId: string, items: SeedItem[], addedBy?: TestUser): SeededItem[] {
  return seed("items", { list_id: listId, items, added_by: addedBy?.id ?? null });
}

export function updateItem(id: string, fields: Record<string, unknown>) {
  seed("update_item", { id, fields });
}

/** Product-link clicks the API stored for a store domain and an origin (shared by every test). */
export function clickCount(domain: string, source: "member" | "public" | "santa"): number {
  return seed<{ count: number }>("click_count", { domain, source }).count;
}

/** Wishly Plus for `days` without Stripe; a negative number makes Plus already over. */
export function setPlan(user: TestUser, days = 30) {
  seed("set_plan", { user_id: user.id, days });
}

export function seedPrices(itemId: string, prices: number[]) {
  seed("prices", { item_id: itemId, prices });
}

export function seedNotification(
  user: TestUser,
  note: { title: string; body: string; listId?: string; itemId?: string },
) {
  seed("notification", {
    user_id: user.id,
    title: note.title,
    body: note.body,
    list_id: note.listId ?? null,
    item_id: note.itemId ?? null,
  });
}

/** Items in the order the site shows them in Manual sorting: by saved position. */
export async function listItems(user: TestUser, listId: string) {
  const { data } = await api<{
    items: {
      id: string;
      name: string;
      position: number;
      reserved: boolean;
      reserved_by_me: boolean;
    }[];
  }>(user.token, "GET", `/api/lists/${listId}/items`);
  return [...data.items].sort((a, b) => a.position - b.position);
}

/** Owner with one shared list and three priced items: the common starting point. */
export async function ownerWithList(label = "dona") {
  const owner = await registerUser(label, "Ana Dona");
  const list = await createList(owner, "Casa nova");
  const items = seedItems(
    list.id,
    [
      { name: "Cafeteira Nespresso", price: 599.9 },
      { name: "Fone Bluetooth", price: 249 },
      { name: "Jogo de panelas", price: 389.5 },
    ],
    owner,
  );
  return { owner, list, items };
}

// --- Secret Santa ---

export type SantaParticipantPayload = {
  id: string;
  name: string;
  claimed: boolean;
  viewed: boolean;
  has_wishlist: boolean;
  is_me: boolean;
};

export type SantaGroupPayload = {
  id: string;
  slug: string;
  name: string;
  status: "draft" | "drawn";
  draw_version: number;
  delete_after: string;
  participants: SantaParticipantPayload[];
};

export async function createSantaGroup(
  owner: TestUser,
  names: string[],
  overrides: Record<string, unknown> = {},
): Promise<SantaGroupPayload> {
  const { status, data } = await api<SantaGroupPayload>(
    owner.token,
    "POST",
    "/api/secret-santa/groups",
    { name: "Família", participants: names, exclusions: [], ...overrides },
  );
  if (status !== 201) throw new Error(`create group failed: ${status} ${JSON.stringify(data)}`);
  return data;
}

export async function drawSanta(owner: TestUser, group: SantaGroupPayload, redo = false) {
  const { status, data } = await api<SantaGroupPayload>(
    owner.token,
    "POST",
    `/api/secret-santa/groups/${group.id}/draw`,
    { expected_version: group.draw_version, redo },
  );
  if (status !== 200) throw new Error(`draw failed: ${status} ${JSON.stringify(data)}`);
  return data;
}

/** Moves an event's date straight in the database (the API refuses dates in the past). */
export function setEventStart(eventId: string, startsAt: string) {
  seed("event_starts", { id: eventId, starts_at: startsAt });
}

/** Claims a name straight through the API and returns the personal token. */
export async function claimSanta(group: SantaGroupPayload, name: string): Promise<string> {
  const person = group.participants.find((entry) => entry.name === name);
  if (!person) throw new Error(`no ${name} in the group`);
  const { status, data } = await api<{ token: string }>(
    null,
    "POST",
    `/api/secret-santa/${group.slug}/claim`,
    { participant_id: person.id },
  );
  if (status !== 200) throw new Error(`claim failed: ${status} ${JSON.stringify(data)}`);
  return data.token;
}

export async function santaMe(slug: string, token: string) {
  const { data } = await api<{ receiver: { name: string } | null; viewed: boolean }>(
    null,
    "GET",
    `/api/secret-santa/${slug}/me`,
    undefined,
    { "x-participant-token": token },
  );
  return data;
}
