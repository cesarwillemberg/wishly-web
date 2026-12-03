"use client";

import { Check, Circle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  STRENGTH_LABELS,
  passwordRules,
  shownStrength,
  type Strength,
} from "@/lib/password-policy";
import { cn } from "@/lib/utils";

const BAR: Record<Strength, string> = {
  0: "bg-danger",
  1: "bg-danger",
  2: "bg-accent",
  3: "bg-forest",
  4: "bg-forest",
};

/**
 * A four-segment meter, its label and the rules the API enforces, each ticked as it is met.
 * The zxcvbn dictionary is fetched the first time the person types; until it arrives the meter
 * uses the quick estimate, and it never rates a password the API would refuse above "Fraca".
 */
export function PasswordStrength({
  password,
  email,
  name,
  id,
}: {
  password: string;
  email: string;
  name: string;
  id: string;
}) {
  const [estimate, setEstimate] = useState<((value: string, inputs: string[]) => Strength) | null>(
    null,
  );

  useEffect(() => {
    if (!password || estimate) return;
    let cancelled = false;
    void import("@/lib/zxcvbn")
      .then((module) => {
        if (!cancelled) setEstimate(() => module.estimateStrength);
      })
      .catch(() => {
        // Offline or blocked: the quick estimate keeps working.
      });
    return () => {
      cancelled = true;
    };
  }, [password, estimate]);

  const inputs = useMemo(
    () => [name, email, email.split("@")[0] ?? ""].filter((value) => value.length >= 3),
    [name, email],
  );
  const score = useMemo(
    () => shownStrength(password, estimate ? estimate(password, inputs) : null, email),
    [password, estimate, inputs, email],
  );
  const rules = passwordRules(password);

  return (
    <div id={id} className="mt-3">
      <div className="flex items-center gap-3">
        <div aria-hidden className="grid flex-1 grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((segment) => (
            <span
              key={segment}
              className={cn(
                "h-1.5 rounded-full transition-colors duration-200",
                password && segment < Math.max(score, 1) ? BAR[score] : "bg-line",
              )}
            />
          ))}
        </div>
        <p aria-live="polite" className="w-24 text-end text-sm font-semibold text-ink">
          {password ? (
            STRENGTH_LABELS[score]
          ) : (
            <span className="font-normal text-muted">Força</span>
          )}
        </p>
      </div>
      <ul className="mt-3 space-y-1.5" aria-label="Requisitos da senha">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={cn(
              "flex items-center gap-2 text-sm transition-colors",
              rule.ok ? "text-forest" : "text-muted",
            )}
          >
            {rule.ok ? (
              <Check aria-hidden strokeWidth={3} className="size-4 shrink-0" />
            ) : (
              <Circle aria-hidden className="size-4 shrink-0" />
            )}
            <span>
              {rule.label}
              <span className="sr-only">{rule.ok ? " (atendido)" : " (pendente)"}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
