"use client";

import { CreditCard, QrCode, type LucideIcon } from "lucide-react";
import { useId } from "react";

import type { PaymentMethod } from "@/lib/plans";
import { cn } from "@/lib/utils";

const OPTIONS: { value: PaymentMethod; label: string; icon: LucideIcon }[] = [
  { value: "card", label: "Cartão", icon: CreditCard },
  { value: "pix", label: "Pix", icon: QrCode },
];

/** Card or Pix, as two native radios: the browser gives the arrow keys and the grouping. */
export function PaymentMethodChoice({
  legend,
  value,
  onChange,
  hints,
  disabled = false,
  className,
}: {
  legend: string;
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  /** Shown below the choice for the selected method; a method without a hint shows nothing. */
  hints?: Partial<Record<PaymentMethod, string>>;
  disabled?: boolean;
  className?: string;
}) {
  const name = useId();
  const hintId = `${name}-hint`;
  const hint = hints?.[value];

  return (
    <fieldset
      disabled={disabled}
      aria-describedby={hint ? hintId : undefined}
      className={cn("min-w-0", className)}
    >
      <legend className="mb-1.5 text-sm font-semibold text-ink">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {OPTIONS.map(({ value: option, label, icon: Icon }) => (
          <label key={option} className={cn(disabled ? "cursor-not-allowed" : "cursor-pointer")}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="peer sr-only"
            />
            <span className="flex h-12 items-center justify-center gap-2 rounded-lg border border-control bg-surface px-2 text-[15px] text-ink transition-colors hover:bg-paper peer-checked:border-accent peer-checked:bg-chip peer-checked:font-semibold peer-focus-visible:ring-[1.4px] peer-focus-visible:ring-accent peer-disabled:opacity-60 peer-disabled:hover:bg-surface">
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {label}
            </span>
          </label>
        ))}
      </div>
      {hint ? (
        <p id={hintId} aria-live="polite" className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}
