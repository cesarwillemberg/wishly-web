import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import { API_DIR, API_PYTHON, API_URL, SEED_SCRIPT, apiEnv } from "./env";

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

export async function registerUser(label = "pessoa", name?: string): Promise<TestUser> {
  const email = `${unique(label)}@example.com`;
  const displayName = name ?? label;
  const { status, data } = await api<{ token: string; user: { id: string } }>(
    null,
    "POST",
    "/api/auth/register",
    { email, password: PASSWORD, name: displayName },
  );
  if (status !== 201) throw new Error(`register failed: ${status} ${JSON.stringify(data)}`);
  await api(data.token, "PATCH", "/api/me", { display_name: displayName });
  return { id: data.user.id, email, name: displayName, token: data.token };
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
