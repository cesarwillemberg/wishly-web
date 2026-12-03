"use client";

import { useLayoutEffect, useRef } from "react";

import { play } from "@/components/motion/gsap";
import { DURATION, EASE } from "@/lib/motion";

/**
 * Runs `run` after a render in which `value` changed, never on the first one: a card that mounts
 * (a page load, the draggable cards replacing the plain ones) shows its state without a flourish.
 */
export function useOnChange<T>(value: T, run: (previous: T) => void) {
  const previous = useRef(value);
  const latest = useRef(run);
  useLayoutEffect(() => {
    latest.current = run;
  });
  useLayoutEffect(() => {
    if (Object.is(previous.current, value)) return;
    const before = previous.current;
    previous.current = value;
    latest.current(before);
  }, [value]);
}

/** A short squeeze and release, for a button whose state just flipped. */
export function pop(element: HTMLElement | null, from = 0.88) {
  if (!element) return;
  play(
    element,
    { scale: from },
    { scale: 1, duration: DURATION.slow, ease: EASE.pop, overwrite: true, clearProps: "transform" },
    element,
  );
}

/** Something that just appeared fades in from slightly below. */
export function rise(element: HTMLElement | null) {
  if (!element) return;
  play(
    element,
    { opacity: 0, y: 6 },
    {
      opacity: 1,
      y: 0,
      duration: DURATION.base,
      ease: EASE.enter,
      overwrite: true,
      clearProps: "opacity,transform",
    },
    element,
  );
}

/** A photo that turns grey (bought) or back to colour, instead of switching at once. */
export function tint(element: HTMLElement | null, bought: boolean) {
  if (!element) return;
  const colour = { opacity: 1, filter: "grayscale(0)" };
  const grey = { opacity: 0.45, filter: "grayscale(1)" };
  play(
    element,
    bought ? colour : grey,
    {
      ...(bought ? grey : colour),
      duration: DURATION.slow,
      ease: EASE.move,
      overwrite: true,
      clearProps: "opacity,filter",
    },
    element,
  );
}
