/**
 * The name the API stores while it reads a link whose name was not typed. Must match
 * `PENDING_NAME` in wishly-core-api/app/extractor.py.
 */
export const PENDING_NAME = "Buscando nome…";

export type PendingParts = {
  /** The API is still reading the store page. */
  pending: boolean;
  /** The name is still the API placeholder (a typed name shows at once). */
  name: boolean;
  /** No price yet (a price typed by hand arrives before the read ends). */
  price: boolean;
};

/**
 * Which parts of an item card still wait for the store read, so only those show a skeleton. The
 * photo is decided by the card, because it also depends on whether the image failed to load.
 */
export function pendingParts(item: {
  status: string;
  name: string;
  price: number | null;
}): PendingParts {
  const pending = item.status === "pending";
  return {
    pending,
    name: pending && item.name.trim() === PENDING_NAME,
    price: pending && item.price == null,
  };
}
