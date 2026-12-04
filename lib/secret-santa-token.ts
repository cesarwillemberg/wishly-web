/**
 * The personal token of a secret Santa participant, kept only in this browser's localStorage,
 * one per group slug. It is never put in a URL the server sees: the personal link carries it in
 * the fragment (`#p=`), which `takeTokenFromHash` reads so the page can store it and clean the URL.
 */
export const SANTA_STORAGE_KEY = "wishly_secret_santa_v1";

export type TokenStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// The alphabet of the API's token_urlsafe and of the public BFF, so a stored value cannot inject
// anything into the request header.
const SAFE_VALUE = /^[A-Za-z0-9_-]{1,200}$/;

function readAll(storage: TokenStorage): Record<string, string> {
  let raw: string | null;
  try {
    raw = storage.getItem(SANTA_STORAGE_KEY);
  } catch {
    return {};
  }
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const result: Record<string, string> = {};
  for (const [slug, token] of Object.entries(parsed as Record<string, unknown>)) {
    if (SAFE_VALUE.test(slug) && typeof token === "string" && SAFE_VALUE.test(token)) {
      result[slug] = token;
    }
  }
  return result;
}

function writeAll(storage: TokenStorage, value: Record<string, string>) {
  try {
    if (Object.keys(value).length === 0) storage.removeItem(SANTA_STORAGE_KEY);
    else storage.setItem(SANTA_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Private mode or a full quota: the personal link still works.
  }
}

export function tokenOk(token: string): boolean {
  return SAFE_VALUE.test(token);
}

export function readToken(storage: TokenStorage, slug: string): string | null {
  return readAll(storage)[slug] ?? null;
}

export function writeToken(storage: TokenStorage, slug: string, token: string) {
  if (!SAFE_VALUE.test(slug) || !SAFE_VALUE.test(token)) return;
  writeAll(storage, { ...readAll(storage), [slug]: token });
}

export function removeToken(storage: TokenStorage, slug: string) {
  const all = readAll(storage);
  if (!(slug in all)) return;
  delete all[slug];
  writeAll(storage, all);
}

/** The token in a personal link's fragment (`#p=...`), or null. */
export function takeTokenFromHash(hash: string): string | null {
  const value = new URLSearchParams(hash.replace(/^#/, "")).get("p");
  return value && SAFE_VALUE.test(value) ? value : null;
}
