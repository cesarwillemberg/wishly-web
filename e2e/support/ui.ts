import { expect, type Locator, type Page } from "@playwright/test";

import { PASSWORD, type TestUser } from "./api";

/** Signs in through the real form, the same way a person would. */
export async function loginThroughForm(page: Page, user: TestUser, password = PASSWORD) {
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).not.toHaveURL(/\/entrar/);
}

/** Faster sign-in for tests that are about something else: sets the httpOnly cookie directly. */
export async function loginQuick(page: Page, user: TestUser, password = PASSWORD) {
  const response = await page.request.post("/api/auth/login", {
    data: { email: user.email, password },
  });
  expect(response.ok()).toBeTruthy();
}

export async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "the page must not scroll sideways").toBeLessThanOrEqual(1);
}

export async function setTheme(page: Page, theme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((value) => localStorage.setItem("wishly_theme", value), "system");
}

/** True when the control is on screen and inside the viewport width. */
export async function fitsHorizontally(page: Page, selector: ReturnType<Page["locator"]>) {
  const box = await selector.boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(box, "element must be rendered").not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
}

/**
 * Waits until every animation has finished (components/motion marks running ones with
 * `data-animating`). Call it before measuring with `boundingBox()`, which includes transforms.
 */
export async function settled(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.querySelector("[data-animating]") === null), {
      message: "waiting for animations to finish",
    })
    .toBe(true);
}

/**
 * Waits until React has attached to the element. The page is server-rendered, so a field can be
 * filled and a button clicked before any handler exists; the browser then submits the form natively
 * and the app never sees it. Real people are slower than that; tests are not.
 */
export async function ready(locator: Locator) {
  await expect
    .poll(
      () => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactProps"))),
      {
        message: "waiting for the page to become interactive",
      },
    )
    .toBe(true);
}
