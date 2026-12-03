/**
 * Runs a tour with driver.js. Only loaded through `import()` (see onboarding-provider.tsx), so
 * neither the library nor its stylesheet is part of a page's first load. The look lives in
 * globals.css under `.driver-popover.wishly-tour`, built from the theme variables.
 */
import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

import { tourSelector, type TourStep } from "@/lib/onboarding";

export type TourHandle = { stop: () => void };

/** On screen: present and not hidden by `display: none` (as the phone-only and wide-only parts are). */
function visible(selector: string): boolean {
  const element = document.querySelector(selector);
  return element != null && element.getClientRects().length > 0;
}

export function runTour(
  steps: readonly TourStep[],
  { onEnd }: { onEnd: (finished: boolean) => void },
): TourHandle | null {
  const driveSteps: DriveStep[] = steps
    .filter((step) => !step.target || visible(tourSelector(step.target)))
    .map((step) => ({
      element: step.target ? tourSelector(step.target) : undefined,
      popover: { title: step.title, description: step.description },
    }));
  if (driveSteps.length === 0) return null;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ended = false;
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
    // A click on the highlighted button would open a dialog under the overlay.
    disableActiveInteraction: true,
    overlayClickBehavior: "none",
    skipMissingElement: true,
    onDestroyed: (_element, _step, { reason }) => {
      if (ended) return;
      ended = true;
      onEnd(reason === "done");
    },
  });
  tour.drive();
  return { stop: () => tour.destroy() };
}
