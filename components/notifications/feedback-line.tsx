"use client";

import type { NotificationFeedback } from "@/components/notifications/use-notifications";
import { cn } from "@/lib/utils";

/** The result of the last action. An error is announced at once; a delete offers to be undone. */
export function FeedbackLine({
  feedback,
  busy,
  onUndo,
  className,
}: {
  feedback: NotificationFeedback | null;
  busy: boolean;
  onUndo: (id: string) => void;
  className?: string;
}) {
  if (!feedback) return null;
  const error = feedback.kind === "error";
  return (
    <p
      role={error ? "alert" : "status"}
      aria-live={error ? "assertive" : "polite"}
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl p-3 text-sm",
        error ? "bg-danger/10 text-danger" : "bg-forest/10 text-forest",
        className,
      )}
    >
      <span>{feedback.text}</span>
      {feedback.undoId ? (
        <button
          type="button"
          disabled={busy}
          className="shrink-0 cursor-pointer font-semibold underline underline-offset-4 outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent disabled:opacity-55"
          onClick={() => onUndo(feedback.undoId!)}
        >
          Desfazer
        </button>
      ) : null}
    </p>
  );
}
