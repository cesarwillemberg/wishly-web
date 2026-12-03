"use client";

import { useRef, type RefObject } from "react";

import { play, useGSAP } from "@/components/motion/gsap";
import { DURATION, EASE } from "@/lib/motion";

/**
 * Slides a side panel in from its edge while its backdrop fades, and back out before `done` unmounts
 * it (see usePresence). Reopening during the exit turns it around from where it is. The panel's
 * transform is cleared once it is in place, so `fixed` content opened from it pins to the window.
 */
export function useSlidePanel({
  open,
  present,
  done,
  side,
  root,
  panel,
  backdrop,
}: {
  open: boolean;
  present: boolean;
  done: () => void;
  side: "left" | "right";
  root: RefObject<HTMLElement | null>;
  panel: RefObject<HTMLElement | null>;
  backdrop: RefObject<HTMLElement | null>;
}) {
  const entered = useRef(false);
  useGSAP(
    () => {
      if (!present || !panel.current || !backdrop.current) {
        entered.current = false;
        return;
      }
      const away = side === "right" ? 100 : -100;
      if (open) {
        const fresh = !entered.current;
        entered.current = true;
        play(
          backdrop.current,
          fresh ? { opacity: 0 } : null,
          {
            opacity: 1,
            duration: DURATION.base,
            ease: EASE.enter,
            overwrite: true,
            clearProps: "opacity",
          },
          root.current,
        );
        play(
          panel.current,
          fresh ? { xPercent: away } : null,
          {
            xPercent: 0,
            duration: DURATION.slow,
            ease: EASE.enter,
            overwrite: true,
            clearProps: "transform",
          },
          root.current,
        );
      } else {
        const exit = { duration: DURATION.base, ease: EASE.exit, overwrite: true } as const;
        play(backdrop.current, null, { ...exit, opacity: 0 }, root.current);
        play(panel.current, null, { ...exit, xPercent: away, onComplete: done }, root.current);
      }
    },
    { dependencies: [open, present] },
  );
}
