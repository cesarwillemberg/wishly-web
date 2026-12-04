/**
 * Stops the page, and any panel behind a dialog, from scrolling. The panels are the elements
 * marked `data-scroll-lock` (see globals.css); mark any new scrolling container the same way.
 * A counter keeps stacked dialogs from unlocking the page while one is still open.
 *
 * Kept apart from `modal.tsx` so dialogs without animation (the secret Santa participant page)
 * can share the same counter without loading GSAP.
 */
let lockCount = 0;

export function lockPageScroll() {
  const root = document.documentElement;
  lockCount += 1;
  root.dataset.modalOpen = "true";
  return () => {
    lockCount -= 1;
    if (lockCount > 0) return;
    lockCount = 0;
    delete root.dataset.modalOpen;
  };
}
