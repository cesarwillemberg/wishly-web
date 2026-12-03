"use client";

import { useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { INVALID_CLASS } from "./field";

const LENGTH = 6;

/**
 * Six digit boxes over one real input. Typing, pasting "123 456", the mobile keyboard's one-time-code
 * suggestion and screen readers all work on that single input; the boxes only show its value.
 */
export function CodeInput({
  value,
  onChange,
  onComplete,
  id,
  label = "Código de 6 números",
  invalid,
  disabled,
  describedBy,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Called once the sixth digit is in, so the form can send at once. */
  onComplete?: (value: string) => void;
  id: string;
  label?: string;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  function change(raw: string) {
    const next = raw.replace(/\D/g, "").slice(0, LENGTH);
    onChange(next);
    if (next.length === LENGTH && next !== value) onComplete?.(next);
  }

  return (
    <div className="relative" onClick={() => input.current?.focus()}>
      <input
        ref={input}
        id={id}
        value={value}
        onChange={(event) => change(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={LENGTH + 2}
        aria-label={label}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        spellCheck={false}
        autoCorrect="off"
        className="absolute inset-0 z-10 size-full cursor-text opacity-0"
      />
      <div aria-hidden className="grid grid-cols-6 gap-2 sm:gap-3">
        {Array.from({ length: LENGTH }, (_, index) => {
          const active = focused && index === Math.min(value.length, LENGTH - 1);
          return (
            <div
              key={index}
              className={cn(
                "flex h-14 items-center justify-center rounded-lg border bg-surface font-display text-[28px] font-semibold text-ink transition-[border-color,box-shadow] sm:h-16",
                invalid ? "border-danger" : "border-control",
                active &&
                  (invalid ? "ring-[1.4px] ring-danger" : "border-accent ring-[1.4px] ring-accent"),
                disabled && "opacity-55",
                INVALID_CLASS,
              )}
            >
              {value[index] ?? ""}
              {active && !value[index] ? (
                <span className="h-7 w-px animate-pulse bg-accent motion-reduce:animate-none" />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
