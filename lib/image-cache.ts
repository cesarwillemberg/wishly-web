const ITEM_IMAGE_PATH = /^items\/[^/]+\/image$/;
// Shared lists, and lists linked to a secret Santa group (signed per photo, but a list can be
// unlinked at any time, so the same five minutes apply).
const PUBLIC_IMAGE_PATH = /^(?:share|secret-santa|event-pages)\/[^/]+\/items\/[^/]+\/image$/;

export const NO_STORE = "private, no-store";
/** The URL carries `?v=<updatedAt>`, so a changed image is a new URL and may be kept for good. */
export const IMMUTABLE = "private, max-age=31536000, immutable";
/**
 * Public item URLs have no version, so a regenerated or revoked share link must stop showing
 * photos soon: five minutes at most.
 */
export const PUBLIC_SHORT = "private, max-age=300";

/** `Cache-Control` for an image answer from the authenticated BFF. */
export function itemImageCacheControl(backendPath: string, search: string, ok: boolean): string {
  if (!ok || !ITEM_IMAGE_PATH.test(backendPath)) return NO_STORE;
  const version = new URLSearchParams(search).get("v");
  return version ? IMMUTABLE : NO_STORE;
}

/** `Cache-Control` for an image answer from the public BFF. */
export function publicImageCacheControl(backendPath: string, ok: boolean): string {
  return ok && PUBLIC_IMAGE_PATH.test(backendPath) ? PUBLIC_SHORT : NO_STORE;
}
