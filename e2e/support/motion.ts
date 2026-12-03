import type { Page } from "@playwright/test";

type MotionWindow = Window & { __motion: string[] };

/**
 * Records every animation that starts on the page. components/motion marks a running animation with
 * `data-animating`; each time an element gains it, its name lands in the log: "dialog", "drawer",
 * "sidebar", its `data-motion` label, its role, or its tag. The animations are short, so a test that
 * looked at the screen at the right moment would be flaky; the log does not miss any.
 */
export async function recordMotion(page: Page) {
  await page.addInitScript(() => {
    const log: string[] = [];
    (window as unknown as MotionWindow).__motion = log;
    const name = (element: Element) =>
      element.hasAttribute("data-modal-root")
        ? "dialog"
        : element.hasAttribute("data-drawer-root")
          ? "drawer"
          : element.hasAttribute("data-mobile-sidebar")
            ? "sidebar"
            : (element.getAttribute("data-motion") ??
              element.getAttribute("role") ??
              element.tagName.toLowerCase());
    new MutationObserver((records) => {
      for (const record of records) {
        const element = record.target as Element;
        if (record.oldValue === null && element.hasAttribute("data-animating")) {
          log.push(name(element));
        }
      }
    }).observe(document, {
      attributes: true,
      attributeOldValue: true,
      subtree: true,
      attributeFilter: ["data-animating"],
    });
  });
  return {
    entries: () => page.evaluate(() => [...(window as unknown as MotionWindow).__motion]),
    clear: () =>
      page.evaluate(() => {
        (window as unknown as MotionWindow).__motion.length = 0;
      }),
  };
}
