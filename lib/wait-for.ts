/**
 * Resolves true as soon as `check` returns true, or false once `timeoutMs` has passed. Used by the
 * tutorials to wait for a dialog's chunk to load and its entrance to start before pointing at it.
 */
export function waitFor(
  check: () => boolean,
  { timeoutMs = 2000, intervalMs = 50 }: { timeoutMs?: number; intervalMs?: number } = {},
): Promise<boolean> {
  if (check()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const poll = () => {
      if (check()) return resolve(true);
      if (Date.now() - startedAt >= timeoutMs) return resolve(false);
      setTimeout(poll, intervalMs);
    };
    setTimeout(poll, intervalMs);
  });
}
