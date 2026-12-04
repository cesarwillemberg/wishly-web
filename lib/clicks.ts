/**
 * Counting clicks on product links. The API stores only the store's domain and where the click
 * came from; the browser sends the item id so the API can find that domain itself.
 */

export type ClickSource = "member" | "public" | "santa";

export const CLICK_PATH = "/api/public/clicks";

export function clickBody(itemId: string, source: ClickSource): string {
  return JSON.stringify({ item_id: itemId, source });
}

/** Fire and forget: the new tab opens at once, and a failure here never reaches the person. */
export function trackClick(itemId: string, source: ClickSource): void {
  if (typeof navigator === "undefined") return;
  const body = new Blob([clickBody(itemId, source)], { type: "application/json" });
  try {
    if (navigator.sendBeacon?.(CLICK_PATH, body)) return;
  } catch {
    // Some browsers refuse a beacon with a JSON body; the request below still goes.
  }
  void fetch(CLICK_PATH, {
    method: "POST",
    body,
    keepalive: true,
    headers: { "content-type": "application/json" },
  }).catch(() => undefined);
}
