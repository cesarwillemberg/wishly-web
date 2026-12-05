"use client";

import { useEffect } from "react";

import { gsap, play } from "@/components/motion/gsap";
import { DURATION, EASE, prefersReducedMotion } from "@/lib/motion";

/*
  Fades the landing's `[data-reveal]` blocks in as they scroll into view. The server HTML is the
  final state: without JavaScript, or for people who asked for less motion, nothing moves. Only
  blocks still below the screen when the page starts are hidden, so nothing visible ever flashes.
  It moves the blocks themselves, never an ancestor of the page, and clears the styles at the end.
*/
export function LandingReveal({ rootId }: { rootId: string }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root || prefersReducedMotion() || typeof IntersectionObserver !== "function") return;
    const blocks = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const below = blocks.filter((block) => block.getBoundingClientRect().top > window.innerHeight);
    if (below.length === 0) return;

    gsap.set(below, { opacity: 0, y: 24 });
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          play(entry.target, null, {
            opacity: 1,
            y: 0,
            duration: DURATION.slow * 2,
            ease: EASE.enter,
            clearProps: "opacity,transform",
          });
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    for (const block of below) observer.observe(block);
    return () => {
      observer.disconnect();
      gsap.set(below, { clearProps: "opacity,transform" });
    };
  }, [rootId]);

  return null;
}
