import { Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

type CheckboxProps = Omit<ComponentProps<"input">, "type" | "children"> & {
  /** The label. It may hold links; clicking a link does not toggle the box. */
  children: ReactNode;
  error?: string | null;
};

/** A real checkbox (keyboard, forms and screen readers work as usual), drawn to match the site. */
export function Checkbox({ className, children, error, id, ...props }: CheckboxProps) {
  const errorId = error && id ? `${id}-error` : undefined;
  return (
    <div className={className}>
      <label className="flex cursor-pointer items-start gap-3 leading-[1.45]">
        <span className="relative mt-0.5 flex size-5 shrink-0">
          <input
            id={id}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            className={cn(
              "peer size-5 cursor-pointer appearance-none rounded-md border border-control bg-surface transition-colors checked:border-accent checked:bg-accent focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none aria-[invalid=true]:border-danger disabled:opacity-55",
            )}
            {...props}
          />
          <Check
            aria-hidden
            strokeWidth={3}
            className="pointer-events-none absolute inset-0 m-auto size-3.5 text-on-accent opacity-0 transition-opacity peer-checked:opacity-100"
          />
        </span>
        <span className="text-[15px] text-ink">{children}</span>
      </label>
      {error ? (
        <p id={errorId} aria-live="polite" className="mt-1.5 ps-8 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
