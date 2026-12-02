const blockedRetryMessage =
  "A loja bloqueou a busca automática. Edite o preço ou toque em Tentar de novo.";
const genericRetryMessage =
  "Não consegui atualizar agora. Edite o preço ou toque em Tentar de novo.";

/** One short line for the card, matching the Flutter scrape copy. */
export function conciseScrapeMessage(raw: string): string {
  const trimmed = raw.replaceAll(/\s+/g, " ").trim();
  const keptAt = trimmed.toLowerCase().indexOf("mantivemos ");
  const head = (keptAt > 0 ? trimmed.slice(0, keptAt) : trimmed).trim();
  const folded = head.toLowerCase();
  if (folded.includes("bloqueia") || folded.includes("bloqueou")) return blockedRetryMessage;
  if (keptAt > 0) {
    if (!head) return genericRetryMessage;
    const end = head.endsWith(".") || head.endsWith("!") || head.endsWith("?") ? "" : ".";
    return `${head}${end}`;
  }
  return trimmed;
}

/** How long the list keeps polling a scrape. A ScraperAPI read with render can take 65 seconds. */
export const PENDING_POLL_MS = 90_000;
export const PENDING_POLL_INTERVAL_MS = 2000;

export type PendingPollClock = { key: string; since: number } | null;

/**
 * Polling interval for a list snapshot, or false to stop. The window restarts whenever the set of
 * pending items changes (a new item, or a refresh that bumps `updatedAt`), so one slow item that ran
 * out of time does not stop polling for the next one.
 */
export function pendingPollInterval(
  items: readonly { id: string; status: string; updatedAt: string }[],
  clock: { current: PendingPollClock },
  now: number,
): number | false {
  const pending = items.filter((item) => item.status === "pending");
  if (pending.length === 0) {
    clock.current = null;
    return false;
  }
  const key = pending
    .map((item) => `${item.id}@${item.updatedAt}`)
    .sort()
    .join("|");
  if (clock.current?.key !== key) clock.current = { key, since: now };
  return now - clock.current.since > PENDING_POLL_MS ? false : PENDING_POLL_INTERVAL_MS;
}

export function offerScrapeRetry(status: string, message?: string | null): boolean {
  if (status !== "failed" && status !== "partial") return false;
  const text = message ?? "";
  if (text.startsWith("Atualizamos")) return false;
  return (
    status === "failed" || text.includes("Tentar de novo") || text.toLowerCase().includes("bloque")
  );
}
