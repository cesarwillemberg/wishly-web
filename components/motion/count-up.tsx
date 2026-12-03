"use client";

import { useRef } from "react";

import { useOnChange } from "@/components/motion/feedback";
import { gsap, play } from "@/components/motion/gsap";
import { formatMoney } from "@/lib/money";
import { DURATION, interpolateAmount } from "@/lib/motion";

/**
 * An amount of money that runs to its new value instead of jumping, in whole cents. React renders
 * the final text (so the server HTML, the first paint and screen readers all get it); the count
 * only rewrites the text while it runs and ends on that same text. A change in the middle of a
 * count carries on from the number on screen.
 */
export function CountUp({
  amount,
  currency,
  className,
  as: Tag = "p",
}: {
  amount: number;
  currency: string | null;
  className?: string;
  as?: "p" | "span";
}) {
  const element = useRef<HTMLParagraphElement & HTMLSpanElement>(null);
  const shown = useRef(amount);
  const running = useRef<gsap.core.Tween | null>(null);

  useOnChange(amount, (before) => {
    const target = element.current;
    if (!target) return;
    const from = running.current ? shown.current : before;
    running.current?.kill();
    running.current = null;
    const write = (value: number) => {
      shown.current = value;
      target.textContent = formatMoney(value, currency);
    };
    const progress = { t: 0 };
    write(from);
    running.current = play(
      progress,
      null,
      {
        t: 1,
        duration: DURATION.count,
        ease: "power2.out",
        onUpdate: () => write(interpolateAmount(from, amount, progress.t)),
        onComplete: () => {
          running.current = null;
          write(amount);
        },
      },
      target,
    );
  });

  return (
    <Tag ref={element} data-motion="count" className={className}>
      {formatMoney(amount, currency)}
    </Tag>
  );
}
