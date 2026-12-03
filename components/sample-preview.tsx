"use client";

import { useRef } from "react";

import { gsap, useGSAP } from "@/components/motion/gsap";
import { formatMoney } from "@/lib/money";

const SAMPLE_ROWS = [
  { name: "Fone de ouvido sem fio", price: 899.9, reserved: true },
  { name: "Cafeteira italiana", price: 129, reserved: false, wasPrice: 159 },
  { name: "Livro de receitas", price: 74.5, reserved: true, demo: true },
];

/** The price the second row starts from in the demo, before it drops. */
const DROP = SAMPLE_ROWS[1]!;

/*
  Decorative: shows what a shared list looks like. The values are made up. The server HTML is the
  final state. On wide screens, and only for people who did not ask for less motion, a short loop
  then plays what Wishly does: a price drops and somebody reserves a gift. It never marks itself as
  animating (it never ends), so e2e `settled()` is not used on this page.
*/
export function SamplePreview() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const scope = root.current;
        const price = scope?.querySelector<HTMLElement>("[data-demo='price']");
        const free = scope?.querySelector<HTMLElement>("[data-demo='free']");
        const taken = scope?.querySelectorAll<HTMLElement>("[data-demo='taken']");
        if (!price || !free || !taken?.length) return;
        const write = (value: number) => {
          price.textContent = formatMoney(Math.round(value * 100) / 100, "BRL");
        };
        const counter = { value: DROP.wasPrice ?? DROP.price };

        const loop = gsap.timeline({ repeat: -1, repeatDelay: 2.6, delay: 2.4 });
        // Back to how the list looked before: old price, gift still free.
        loop
          .to(taken, { opacity: 0, duration: 0.3, ease: "power2.inOut" }, 0)
          .to(free, { opacity: 1, duration: 0.3, ease: "power2.inOut" }, 0)
          .to(price, { opacity: 0, duration: 0.15, ease: "power2.in" }, 0)
          .call(() => write(DROP.wasPrice ?? DROP.price), [], 0.15)
          .to(price, { opacity: 1, duration: 0.15, ease: "power2.out" }, 0.15)
          // The price drops to today's value.
          .fromTo(
            counter,
            { value: DROP.wasPrice ?? DROP.price },
            {
              value: DROP.price,
              duration: 0.8,
              ease: "power2.out",
              onUpdate: () => write(counter.value),
            },
            1,
          )
          .fromTo(
            price,
            { scale: 1 },
            { scale: 1.08, duration: 0.2, yoyo: true, repeat: 1, ease: "power2.out" },
            1.6,
          )
          // Somebody reserves the book.
          .to(free, { opacity: 0, duration: 0.2, ease: "power2.in" }, 2.2)
          .fromTo(
            taken,
            { opacity: 0, scale: 0.85 },
            { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(2.2)" },
            2.3,
          );

        return () => write(DROP.price);
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div
      ref={root}
      aria-hidden
      className="w-full max-w-md rounded-2xl border border-white/12 bg-white/5 p-5 text-brand-cream"
    >
      <p className="text-sm text-on-ink-muted">Lista de exemplo</p>
      <p className="mt-1 font-display text-2xl font-semibold">Aniversário da Ana</p>
      <ul className="mt-4 divide-y divide-white/10">
        {SAMPLE_ROWS.map((row) => (
          <li key={row.name} className="flex items-center gap-3 py-3">
            <span className="min-w-0 flex-1 truncate">{row.name}</span>
            <span
              data-demo={row.wasPrice ? "price" : undefined}
              className="inline-block origin-right font-display text-lg text-[#8fcbb2]"
            >
              {formatMoney(row.price, "BRL")}
            </span>
            <span className="relative w-24 text-center text-xs font-bold">
              {row.reserved ? (
                <>
                  <span
                    data-demo={row.demo ? "taken" : undefined}
                    className="absolute inset-0 rounded-full bg-[#8fcbb2]/15"
                  />
                  <span
                    data-demo={row.demo ? "taken" : undefined}
                    className="relative block px-2 py-1 text-[#8fcbb2]"
                  >
                    Reservado
                  </span>
                  {row.demo ? (
                    <span
                      data-demo="free"
                      className="absolute inset-0 grid place-items-center text-on-ink-muted opacity-0"
                    >
                      Disponível
                    </span>
                  ) : null}
                </>
              ) : (
                <span className="block px-2 py-1 text-on-ink-muted">Disponível</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
