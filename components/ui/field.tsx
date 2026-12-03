import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** What a control inside a `Field` needs to be tied to its label, hint and error. */
export type FieldControl = {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
};

type FieldProps = {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  className?: string;
  children: (control: FieldControl) => ReactNode;
};

/**
 * A label, a control, a hint and an error that screen readers read together with the control.
 * The control comes in as a function so it gets the ids it must point at.
 */
export function Field({ id, label, hint, error, optional, className, children }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col", className)}>
      <label htmlFor={id} className="mb-1.5 text-sm font-semibold text-ink">
        {label}
        {optional ? <span className="ms-1 font-normal text-muted">(opcional)</span> : null}
      </label>
      {children({
        id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
      })}
      {hint && !error ? (
        <p id={hintId} className="mt-1.5 text-sm leading-[1.4] text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} aria-live="polite" className="mt-1.5 text-sm leading-[1.4] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The red border a control gets when its field has an error. */
export const INVALID_CLASS =
  "aria-[invalid=true]:border-danger aria-[invalid=true]:focus-visible:border-danger aria-[invalid=true]:focus-visible:ring-danger";
