/**
 * Runs a tour with driver.js. Only loaded through `import()` (see onboarding-provider.tsx), so
 * neither the library nor its stylesheet is part of a page's first load. The look lives in
 * globals.css under `.driver-popover.wishly-tour`, built from the theme variables.
 *
 * Tutorials can point at things inside dialogs (`TourStep.scene`). The runner then moves between
 * steps itself: it opens or closes the dialog through the page's controls, waits for the target to
 * show, and only then lets driver.js highlight it.
 */
import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

import { tourSelector, type TourScene, type TourStep } from "@/lib/onboarding";
import { waitFor } from "@/lib/wait-for";

export type TourHandle = { stop: () => void };

/** What a page lets a tutorial do to its dialogs. */
export type TourControls = {
  openItemForm: () => void;
  closeItemForm: () => void;
  openCategories: () => void;
  closeCategories: () => void;
};

/** A dialog's chunk may still be loading, and its entrance takes a moment. */
const TARGET_WAIT_MS = 2500;
const ANIMATION_WAIT_MS = 800;

/** On screen: present, with a size, and not hidden by `display: none` (as phone-only parts are). */
function visible(selector: string): boolean {
  const element = document.querySelector(selector);
  if (!element || element.getClientRects().length === 0) return false;
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.height > 0;
}

export function runTour(
  steps: readonly TourStep[],
  {
    onEnd,
    controls,
  }: {
    onEnd: (finished: boolean) => void;
    /** Read when a step needs a dialog opened or closed; may be null while the page changes. */
    controls?: () => TourControls | null;
  },
): TourHandle | null {
  // Steps inside a dialog cannot be checked yet: their target appears when the dialog opens.
  const usable = steps.filter(
    (step) => step.scene || !step.target || visible(tourSelector(step.target)),
  );
  if (usable.length === 0) return null;

  const driveSteps: DriveStep[] = usable.map((step) => ({
    element: step.target ? tourSelector(step.target) : undefined,
    popover: { title: step.title, description: step.description },
    // A step in a dialog is waited for by this runner, not skipped by driver.js while it is closed.
    skipMissingElement: !step.scene,
    // Inside a dialog the person may read, scroll and type; elsewhere a click on the highlighted
    // button would open a dialog under the overlay.
    disableActiveInteraction: !step.scene,
  }));

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ended = false;
  let finished = false;
  let busy = false;
  let scene: TourScene | null = null;

  function setScene(next: TourScene | null) {
    if (next === scene) return;
    const page = controls?.();
    if (scene === "item-form") page?.closeItemForm();
    if (scene === "categories") page?.closeCategories();
    if (next === "item-form") page?.openItemForm();
    if (next === "categories") page?.openCategories();
    scene = next;
  }

  /** Moves to the next (or previous) step that can be shown, opening its dialog first. */
  async function go(direction: 1 | -1) {
    if (busy || ended) return;
    busy = true;
    try {
      const from = tour.getActiveIndex() ?? 0;
      for (let index = from + direction; index >= 0 && index < usable.length; index += direction) {
        const step = usable[index];
        setScene(step.scene ?? null);
        if (step.target) {
          const selector = tourSelector(step.target);
          const found = await waitFor(() => visible(selector), {
            timeoutMs: step.scene ? TARGET_WAIT_MS : 0,
          });
          if (ended) return;
          if (!found) continue;
          // Let the dialog finish moving in, or the highlight would sit where it started.
          if (step.scene) {
            await waitFor(() => document.querySelector("[data-animating]") == null, {
              timeoutMs: ANIMATION_WAIT_MS,
            });
            if (ended) return;
          }
        }
        tour.moveTo(index);
        return;
      }
      if (direction === 1) {
        // No step is left: the tutorial is done.
        finished = true;
        tour.destroy();
      } else {
        // Nothing before this step can be shown; put the dialog of the current step back.
        setScene(usable[from]?.scene ?? null);
      }
    } finally {
      busy = false;
    }
  }

  const tour = driver({
    steps: driveSteps,
    popoverClass: "wishly-tour",
    showProgress: driveSteps.length > 1,
    progressText: "{{current}} de {{total}}",
    nextBtnText: "Próximo",
    prevBtnText: "Voltar",
    doneBtnText: "Concluir",
    closeBtnLabel: "Fechar tour",
    // The dialog backdrop of the site, in both themes.
    overlayColor: "rgb(26, 20, 16)",
    overlayOpacity: 0.5,
    stagePadding: 6,
    stageRadius: 12,
    popoverOffset: 12,
    animate: !reducedMotion,
    smoothScroll: !reducedMotion,
    disableActiveInteraction: true,
    overlayClickBehavior: "none",
    onNextClick: () => void go(1),
    onPrevClick: () => void go(-1),
    onDestroyed: (_element, _step, { reason }) => {
      if (ended) return;
      ended = true;
      // Whatever ended the tour, a dialog it opened does not stay behind.
      setScene(null);
      onEnd(finished || reason === "done");
    },
  });

  // The first step of a tutorial never sits inside a dialog: the page is on screen when it starts.
  tour.drive();
  return { stop: () => tour.destroy() };
}
