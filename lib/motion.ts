/*
  Motion rules shared by every animation in components/motion/. Kept free of GSAP and React so the
  unit tests can import it. Durations are in seconds, as GSAP takes them.
*/

/**
 * `fast` for exits and small feedback, `base` for entrances, `slow` for sheets and long moves,
 * `count` for a total running to its new value (long enough to read that it changed).
 */
export const DURATION = { fast: 0.15, base: 0.22, slow: 0.3, count: 0.6 } as const;

/** Entrances decelerate, exits accelerate, moves do both. `pop` overshoots a little. */
export const EASE = {
  enter: "power3.out",
  exit: "power2.in",
  move: "power2.inOut",
  pop: "back.out(2.2)",
} as const;

/** Gap between items of a cascade, and the longest a whole cascade may take. */
export const STAGGER_EACH = 0.03;
export const STAGGER_MAX = 0.3;

/** Attribute present on an element while it animates; e2e `settled()` waits for none to remain. */
export const ANIMATING_ATTR = "data-animating";

/** True when the person asked the system for less motion. Always false on the server. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Total spread of a cascade of `count` items: each one a little later, never longer than the cap. */
export function staggerAmount(count: number): number {
  if (count <= 1) return 0;
  return Math.min(STAGGER_MAX, (count - 1) * STAGGER_EACH);
}

/**
 * One string for the order of the cards on screen. It changes when a card moves, appears or leaves
 * (sorting, filters, search, a refetch), and stays the same when only a card's content changes.
 */
export function orderSignature(groups: readonly { key: string; ids: readonly string[] }[]): string {
  return groups.map((group) => `${group.key}:${group.ids.join(",")}`).join("|");
}

/** A value between two amounts of money, rounded to cents so the text never shows fractions of one. */
export function interpolateAmount(from: number, to: number, progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  return Math.round((from + (to - from) * t) * 100) / 100;
}

export type Box = { left: number; top: number; width: number; height: number };

/** How far a card must start from its new place to look like it came from the old one. */
export function flipOffset(before: Box, after: Box): { x: number; y: number } | null {
  const x = before.left - after.left;
  const y = before.top - after.top;
  if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) return null;
  return { x, y };
}

/** True when either place of a moving card is on screen, give or take `margin`; others just jump. */
export function onScreen(before: Box, after: Box, viewportHeight: number, margin = 200): boolean {
  const visible = (box: Box) => box.top + box.height > -margin && box.top < viewportHeight + margin;
  return visible(before) || visible(after);
}
