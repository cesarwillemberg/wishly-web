import { goalRatio } from "@/lib/custom-events";
import { formatCents } from "@/lib/plans";

/** How much of a goal was raised, marked by hand by the organizer. */
export function GoalBar({ raised, goal }: { raised: number | null; goal: number }) {
  const ratio = goalRatio(raised, goal);
  return (
    <div className="mt-3" data-testid="event-goal">
      <p className="text-sm">
        <span className="font-semibold">{formatCents(raised ?? 0)}</span>{" "}
        <span className="text-muted">de {formatCents(goal)}</span>
      </p>
      <div
        role="progressbar"
        aria-label="Quanto já entrou"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        className="mt-2 h-3 w-full overflow-hidden rounded-full bg-paper"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}
