"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";

import { ANIMATING_ATTR, prefersReducedMotion } from "@/lib/motion";

/*
  The one place that imports GSAP. Every animation goes through `play`, which:
  - skips the tween when the person asked for less motion and runs `onComplete` at once, so an exit
    still unmounts and a count still lands on its value;
  - marks `mark` with `data-animating` while it runs, which e2e `settled()` waits on before measuring.
  Never put a transform on an ancestor of the page: `fixed` dialogs would pin to it instead of the
  window. Tweens on dialogs and panels end with `clearProps` for the same reason.
*/

gsap.registerPlugin(useGSAP);

export { gsap, useGSAP };

const running = new WeakMap<Element, number>();

function markStart(element: Element) {
  running.set(element, (running.get(element) ?? 0) + 1);
  element.setAttribute(ANIMATING_ATTR, "");
}

function markEnd(element: Element) {
  const left = (running.get(element) ?? 1) - 1;
  if (left > 0) {
    running.set(element, left);
    return;
  }
  running.delete(element);
  element.removeAttribute(ANIMATING_ATTR);
}

export function play(
  targets: gsap.TweenTarget,
  from: gsap.TweenVars | null,
  to: gsap.TweenVars,
  mark?: Element | null,
): gsap.core.Tween | null {
  if (prefersReducedMotion()) {
    to.onComplete?.();
    return null;
  }
  if (mark) markStart(mark);
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    if (mark) markEnd(mark);
  };
  const { onComplete, onInterrupt } = to;
  const vars: gsap.TweenVars = {
    ...to,
    onComplete() {
      end();
      onComplete?.();
    },
    onInterrupt() {
      end();
      onInterrupt?.();
    },
  };
  return from ? gsap.fromTo(targets, from, vars) : gsap.to(targets, vars);
}

/** Same as `play`, but resolves when the tween ends (at once with less motion). */
export function playAsync(
  targets: gsap.TweenTarget,
  from: gsap.TweenVars | null,
  to: gsap.TweenVars,
  mark?: Element | null,
): Promise<void> {
  return new Promise((resolve) => {
    play(targets, from, { ...to, onComplete: resolve, onInterrupt: resolve }, mark);
  });
}

/** True on screens where dialogs are centered cards instead of bottom sheets (Tailwind `sm`). */
export function isWide(): boolean {
  return window.matchMedia("(min-width: 640px)").matches;
}
