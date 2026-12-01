export const CLAIMS_STORAGE_KEY = "wishly_reservation_claims_v1";

export type ClaimStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type ClaimsByList = Record<string, Record<string, string>>;

// Same alphabet the backend generates (token_urlsafe) and the public BFF accepts. Keeping it strict
// also keeps stored values from injecting separators into the `x-claims` header.
const SAFE_VALUE = /^[A-Za-z0-9_-]+$/;

function readAll(storage: ClaimStorage): ClaimsByList {
  let raw: string | null;
  try {
    raw = storage.getItem(CLAIMS_STORAGE_KEY);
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
  const result: ClaimsByList = {};
  for (const [shareToken, entry] of Object.entries(parsed as Record<string, unknown>)) {
    if (!SAFE_VALUE.test(shareToken) || !entry || typeof entry !== "object") continue;
    if (Array.isArray(entry)) continue;
    const claims: Record<string, string> = {};
    for (const [itemId, claim] of Object.entries(entry as Record<string, unknown>)) {
      if (SAFE_VALUE.test(itemId) && typeof claim === "string" && SAFE_VALUE.test(claim)) {
        claims[itemId] = claim;
      }
    }
    if (Object.keys(claims).length > 0) result[shareToken] = claims;
  }
  return result;
}

function writeAll(storage: ClaimStorage, value: ClaimsByList) {
  try {
    storage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Private mode or a full quota: the reservation still exists, only "desfazer" is lost.
  }
}

export function readClaims(storage: ClaimStorage, shareToken: string): Record<string, string> {
  return readAll(storage)[shareToken] ?? {};
}

export function writeClaim(
  storage: ClaimStorage,
  shareToken: string,
  itemId: string,
  claimToken: string,
) {
  if (!SAFE_VALUE.test(shareToken) || !SAFE_VALUE.test(itemId) || !SAFE_VALUE.test(claimToken)) {
    return;
  }
  const all = readAll(storage);
  all[shareToken] = { ...all[shareToken], [itemId]: claimToken };
  writeAll(storage, all);
}

export function removeClaim(storage: ClaimStorage, shareToken: string, itemId: string) {
  const all = readAll(storage);
  const current = all[shareToken];
  if (!current || !(itemId in current)) return;
  const { [itemId]: _removed, ...rest } = current;
  void _removed;
  if (Object.keys(rest).length > 0) all[shareToken] = rest;
  else delete all[shareToken];
  writeAll(storage, all);
}

/** Item ids whose stored claim no longer matches a reservation made by this browser. */
export function claimsToDrop(
  claims: Record<string, string>,
  items: { id: string; reservedByMe: boolean }[],
): string[] {
  const mine = new Set(items.filter((item) => item.reservedByMe).map((item) => item.id));
  return Object.keys(claims).filter((itemId) => !mine.has(itemId));
}
