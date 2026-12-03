"use client";

import { ChevronRight, Circle, CircleCheck, X } from "lucide-react";
import Link from "next/link";

import { preloadTourRunner, useOnboarding } from "@/components/onboarding/onboarding-provider";
import { Button } from "@/components/ui/button";
import type { WishList } from "@/lib/domain";
import {
  TOUR_TARGETS,
  checklistItems,
  checklistProgress,
  type ChecklistItem,
} from "@/lib/onboarding";

/**
 * "Primeiros passos" on the list home. The items tick themselves from the lists the account
 * already has and from what this browser remembers. A section with an h2 on purpose: the
 * end-to-end suite counts the `article`s and `h3`s of the list cards.
 */
export function GettingStartedCard({
  lists,
  onCreateList,
}: {
  lists: readonly WishList[];
  onCreateList: () => void;
}) {
  const { enabled, state, startTour, dismissChecklist } = useOnboarding();
  if (!enabled || state.checklistDismissed) return null;

  const items = checklistItems(lists, state);
  const { done, total } = checklistProgress(items);
  const complete = done === total;

  return (
    <section
      aria-labelledby="getting-started-title"
      data-tour={TOUR_TARGETS.gettingStarted}
      className="loading-in mt-5 rounded-3xl bg-cream p-5"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2
            id="getting-started-title"
            className="font-display text-2xl leading-tight font-semibold"
          >
            {complete ? "Tudo pronto" : "Primeiros passos"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {complete
              ? "Você já conhece o essencial do Wishly."
              : "Cinco passos para aproveitar o Wishly. Eles se marcam sozinhos."}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-mt-1 -mr-2 shrink-0 px-2.5"
          onClick={dismissChecklist}
        >
          {complete ? null : <X />}
          {complete ? "Fechar" : "Dispensar"}
        </Button>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div
          role="progressbar"
          aria-label="Progresso dos primeiros passos"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="h-2 flex-1 overflow-hidden rounded-full bg-paper"
        >
          <div
            className="h-full rounded-full bg-forest transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
        <span className="shrink-0 text-sm font-semibold text-muted">
          {done} de {total}
        </span>
      </div>
      <ul className="mt-3 grid gap-1 md:grid-cols-2 md:gap-x-4 xl:grid-cols-3">
        {items.map((item) => (
          <li key={item.id}>
            <ChecklistRow
              item={item}
              onCreateList={onCreateList}
              onTour={() => startTour({ page: "home", role: "owner" })}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

const rowClass =
  "flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none";

function ChecklistRow({
  item,
  onCreateList,
  onTour,
}: {
  item: ChecklistItem;
  onCreateList: () => void;
  onTour: () => void;
}) {
  const body = (
    <>
      {item.done ? (
        <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-forest" />
      ) : (
        <Circle aria-hidden className="mt-0.5 size-5 shrink-0 text-control" />
      )}
      <span className="min-w-0 flex-1">
        <span
          className={
            item.done
              ? "block font-semibold text-muted line-through decoration-1"
              : "block font-semibold text-ink"
          }
        >
          {item.title}
          <span className="sr-only">{item.done ? " (concluído)" : ""}</span>
        </span>
        {item.done ? null : (
          <span className="mt-0.5 block text-sm leading-snug text-muted">
            {item.action.kind === "none" ? item.action.hint : item.description}
          </span>
        )}
      </span>
      {item.done || item.action.kind === "none" ? null : (
        <ChevronRight aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" />
      )}
    </>
  );

  if (item.done || item.action.kind === "none") {
    return <div className={rowClass}>{body}</div>;
  }
  if (item.action.kind === "link") {
    return (
      <Link href={item.action.href} className={`${rowClass} hover:bg-paper`}>
        {body}
      </Link>
    );
  }
  const onClick = item.action.kind === "tour" ? onTour : onCreateList;
  return (
    <button
      type="button"
      className={`${rowClass} cursor-pointer hover:bg-paper`}
      onClick={onClick}
      onPointerEnter={item.action.kind === "tour" ? preloadTourRunner : undefined}
      onFocus={item.action.kind === "tour" ? preloadTourRunner : undefined}
    >
      {body}
    </button>
  );
}
