import { Sparkles } from "lucide-react";
import Link from "next/link";

import { ApiError } from "@/lib/client-api";
import { PLAN_LIMIT_STATUS } from "@/lib/plans";
import { cn } from "@/lib/utils";

/** Whether the API refused because the free plan is full (402), not because something is wrong. */
export function isPlanLimit(reason: unknown): boolean {
  return reason instanceof ApiError && reason.status === PLAN_LIMIT_STATUS;
}

/** A refused action that Wishly Plus allows: the API's message and a way to the plans page. */
export function PlanLimitNotice({ message, className }: { message: string; className?: string }) {
  return (
    <div
      role="alert"
      data-plan-limit=""
      className={cn(
        "page-in flex items-start gap-3 rounded-lg border border-accent/30 bg-accent/8 px-4 py-3 text-[15px] leading-[1.45] text-ink",
        className,
      )}
    >
      <Sparkles aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />
      <div className="min-w-0">
        <p>{message}</p>
        <Link
          href="/plano"
          className="mt-1 inline-block font-bold text-accent underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
        >
          Ver o Wishly Plus
        </Link>
      </div>
    </div>
  );
}

/** An error under a form: the plan notice for a limit, plain red text otherwise. */
export function ActionError({
  error,
  className,
}: {
  error: { text: string; plan: boolean } | null;
  className?: string;
}) {
  if (!error) return null;
  if (error.plan) return <PlanLimitNotice message={error.text} className={className} />;
  return <p className={cn("text-danger", className)}>{error.text}</p>;
}

/** The text and kind of a failed action, for `ActionError`. */
export function actionError(reason: unknown, fallback: string): { text: string; plan: boolean } {
  return {
    text: reason instanceof ApiError ? reason.message : fallback,
    plan: isPlanLimit(reason),
  };
}
