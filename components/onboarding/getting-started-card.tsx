"use client";

import { ChevronRight, Circle, CircleCheck, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";

import { preloadTourRunner, useOnboarding } from "@/components/onboarding/onboarding-provider";
import { Button } from "@/components/ui/button";
import type { WishList } from "@/lib/domain";
import {
  TOUR_TARGETS,
  checklistItems,
  checklistProgress,
  type ChecklistItem,
  type TutorialId,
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
  const router = useRouter();
  const pathname = usePathname();
  const { enabled, state, startTour, requestTutorial, dismissChecklist } = useOnboarding();
  if (!enabled || state.checklistDismissed) return null;

  const items = checklistItems(lists, state);
  const { done, total } = checklistProgress(items);
  const complete = done === total;

  // The page opens (or is already open) and starts the tutorial as soon as it is ready.
  function openTutorial(id: TutorialId, href: string) {
    requestTutorial(id, href);
    if (pathname !== href) router.push(href);
  }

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
              onTutorial={openTutorial}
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
  onTutorial,
  onTour,
}: {
  item: ChecklistItem;
  onCreateList: () => void;
  onTutorial: (id: TutorialId, href: string) => void;
  onTour: () => void;
}) {
  const { action } = item;
  // A finished tutorial or tour can be done again; a finished "create a list" has nothing to redo.
  const redo = item.done && (action.kind === "tutorial" || action.kind === "tour");
  const clickable = action.kind === "create-list" ? !item.done : action.kind !== "none";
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
      {redo ? (
        <span aria-hidden className="mt-0.5 shrink-0 text-sm font-semibold text-accent">
          Refazer
        </span>
      ) : clickable && !item.done ? (
        <ChevronRight aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" />
      ) : null}
    </>
  );

  if (!clickable || (item.done && !redo)) {
    return <div className={rowClass}>{body}</div>;
  }
  const onClick = () => {
    if (action.kind === "tutorial") onTutorial(action.id, action.href);
    else if (action.kind === "tour") onTour();
    else onCreateList();
  };
  // Both open driver.js (or a page that does), so its download starts as the pointer arrives.
  const preload =
    action.kind === "tour" || action.kind === "tutorial" ? preloadTourRunner : undefined;
  return (
    <button
      type="button"
      className={`${rowClass} cursor-pointer hover:bg-paper`}
      aria-label={redo ? `Refazer: ${item.title}` : undefined}
      onClick={onClick}
      onPointerEnter={preload}
      onFocus={preload}
    >
      {body}
    </button>
  );
}
