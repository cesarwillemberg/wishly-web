"use client";

import {
  Component,
  createContext,
  createRef,
  useContext,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";

import { gsap, play, playAsync } from "@/components/motion/gsap";
import {
  DURATION,
  EASE,
  STAGGER_EACH,
  STAGGER_MAX,
  flipOffset,
  onScreen,
  prefersReducedMotion,
  type Box,
} from "@/lib/motion";

/*
  Motion of the item cards. GSAP never touches the <article>: dnd-kit writes its own transform there
  while a card is dragged. Each card sits in a slot (`CardSlot`, `data-card-id`) and only the slot
  moves.
  - Cascade: when the cards first appear they fade in one after the other (opacity only, so nothing
    a test measures moves). The first card is the largest paint of the page and shows at once.
  - Moves: when the order of the cards changes (sorting, filters, search, a refetch) every slot on
    screen glides from where it was to where it is now, and new ones fade in. A drag is skipped:
    dnd-kit already moved the card.
*/

const CASCADE_WINDOW_MS = 600;
const SLOT = "data-card-id";
const ROOT = "data-card-moves";

class Cascade {
  startedAt: number | null = null;

  enter(slot: HTMLElement) {
    if (prefersReducedMotion()) return;
    const now = performance.now();
    if (this.startedAt === null) this.startedAt = now;
    const elapsed = now - this.startedAt;
    if (elapsed > CASCADE_WINDOW_MS) return;
    const root = slot.closest(`[${ROOT}]`);
    if (!root) return;
    const index = Array.prototype.indexOf.call(root.querySelectorAll(`[${SLOT}]`), slot);
    if (index <= 0) return;
    if (slot.getBoundingClientRect().top > window.innerHeight) return;
    // Slots that mount a moment later (the draggable cards replacing the plain ones) carry on
    // from where this card's fade is, instead of starting over or flashing.
    const into = elapsed / 1000 - Math.min(STAGGER_MAX, index * STAGGER_EACH);
    if (into >= DURATION.base) return;
    play(
      slot,
      { opacity: into > 0 ? into / DURATION.base : 0 },
      {
        opacity: 1,
        duration: DURATION.base - Math.max(0, into),
        delay: Math.max(0, -into),
        ease: into > 0 ? "none" : EASE.enter,
        clearProps: "opacity",
      },
      root,
    );
  }
}

const CascadeContext = createContext<Cascade | null>(null);

/** The box a card lives in. Grid items stretch, so the card inside keeps `h-full`. */
export function CardSlot({ id, children }: { id: string; children: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  const cascade = useContext(CascadeContext);
  useLayoutEffect(() => {
    if (slot.current) cascade?.enter(slot.current);
  }, [cascade]);
  return (
    <div ref={slot} data-card-id={id} className="h-full">
      {children}
    </div>
  );
}

type Snapshot = Map<string, Box>;

function boxOf(element: Element): Box {
  const rect = element.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

/**
 * Wraps every card of a list. `signature` is the order of the cards (lib/motion.ts orderSignature);
 * when it changes the positions are read just before React moves the DOM and played back after.
 * `skip()` is asked once per change and lets a drag opt out.
 */
export class CardMoves extends Component<{
  signature: string;
  skip: () => boolean;
  className?: string;
  children: ReactNode;
}> {
  root = createRef<HTMLDivElement>();
  cascade = new Cascade();

  getSnapshotBeforeUpdate(previous: { signature: string }): Snapshot | null {
    if (previous.signature === this.props.signature) return null;
    if (this.props.skip() || prefersReducedMotion()) return null;
    const root = this.root.current;
    if (!root) return null;
    const boxes: Snapshot = new Map();
    for (const slot of root.querySelectorAll<HTMLElement>(`[${SLOT}]`)) {
      const id = slot.getAttribute(SLOT);
      if (id) boxes.set(id, boxOf(slot));
    }
    return boxes;
  }

  componentDidUpdate(_props: unknown, _state: unknown, before: Snapshot | null) {
    const root = this.root.current;
    if (!before || !root) return;
    const slots = Array.from(root.querySelectorAll<HTMLElement>(`[${SLOT}]`));
    // Writes, then reads, then writes: one layout for the whole grid.
    gsap.killTweensOf(slots);
    gsap.set(slots, { clearProps: "transform,opacity" });
    const viewport = window.innerHeight;
    const moving: HTMLElement[] = [];
    const offsets: { x: number; y: number }[] = [];
    const entering: HTMLElement[] = [];
    for (const slot of slots) {
      const after = boxOf(slot);
      const old = before.get(slot.getAttribute(SLOT) ?? "");
      if (!old) {
        if (onScreen(after, after, viewport, 0)) entering.push(slot);
        continue;
      }
      const offset = flipOffset(old, after);
      if (offset && onScreen(old, after, viewport)) {
        moving.push(slot);
        offsets.push(offset);
      }
    }
    if (moving.length) {
      play(
        moving,
        { x: (index: number) => offsets[index]!.x, y: (index: number) => offsets[index]!.y },
        { x: 0, y: 0, duration: DURATION.slow, ease: EASE.move, clearProps: "transform" },
        root,
      );
    }
    if (entering.length) {
      play(
        entering,
        { opacity: 0, scale: 0.96 },
        {
          opacity: 1,
          scale: 1,
          duration: DURATION.base,
          delay: moving.length ? DURATION.fast : 0,
          ease: EASE.enter,
          clearProps: "transform,opacity",
        },
        root,
      );
    }
  }

  componentWillUnmount() {
    const root = this.root.current;
    if (root) gsap.killTweensOf(root.querySelectorAll(`[${SLOT}]`));
  }

  render() {
    return (
      <CascadeContext value={this.cascade}>
        <div ref={this.root} data-card-moves data-motion="cards" className={this.props.className}>
          {this.props.children}
        </div>
      </CascadeContext>
    );
  }
}

function slotOf(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[${SLOT}="${CSS.escape(id)}"]`);
}

/** Fades a deleted card out before the list is read again (which then closes the gap). */
export function exitCard(id: string): Promise<void> {
  const slot = slotOf(id);
  if (!slot) return Promise.resolve();
  return playAsync(
    slot,
    null,
    { opacity: 0, scale: 0.94, duration: DURATION.base, ease: EASE.exit, overwrite: true },
    slot.closest(`[${ROOT}]`),
  );
}

/** Brings a card back if it is still on the list after all (the refresh failed). */
export function restoreCard(id: string) {
  const slot = slotOf(id);
  if (slot) gsap.set(slot, { clearProps: "transform,opacity" });
}
