import { expect, test, type Page } from "@playwright/test";

import {
  ACCEPT_ALL,
  CONSENT_COOKIE,
  CONSENT_MAX_AGE,
  serializeConsent,
  type ConsentChoice,
} from "../lib/consent.ts";
import { registerUser } from "./support/api";
import { CONSENT_DECIDED, ONBOARDING_OFF, WEB_URL } from "./support/env";
import { recordMotion } from "./support/motion";
import {
  fitsHorizontally,
  loginQuick,
  noHorizontalOverflow,
  ready,
  setTheme,
  settled,
} from "./support/ui";

// Every other spec starts with the cookie notice already answered (CONSENT_DECIDED in
// support/env.ts). These start with no choice at all.
test.use({ storageState: { cookies: [], origins: ONBOARDING_OFF.origins } });

const VENDORS = /^https:\/\/(www\.googletagmanager\.com|connect\.facebook\.net|www\.clarity\.ms)\//;

/** Answers the third-party tools with an empty script and remembers who was asked. */
async function watchVendors(page: Page) {
  const asked: string[] = [];
  await page.route(VENDORS, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });
  return {
    asked,
    google: () => asked.some((url) => url.includes("googletagmanager.com/gtag/js")),
    meta: () => asked.some((url) => url.includes("connect.facebook.net")),
    clarity: () => asked.some((url) => url.includes("clarity.ms/tag/")),
  };
}

function decided(choice: ConsentChoice, ageDays = 0) {
  return {
    ...CONSENT_DECIDED,
    value: serializeConsent(choice, Date.now() - ageDays * 86_400_000),
    expires: Math.floor(Date.now() / 1000) + CONSENT_MAX_AGE,
  };
}

async function storedChoice(page: Page) {
  const cookie = (await page.context().cookies(WEB_URL)).find((c) => c.name === CONSENT_COOKIE);
  if (!cookie) return null;
  const body = JSON.parse(decodeURIComponent(cookie.value)) as { s: number; m: number };
  return { statistics: body.s === 1, marketing: body.m === 1 };
}

const notice = (page: Page) => page.getByRole("region", { name: "Aviso de cookies" });
const panel = (page: Page) => page.getByRole("dialog", { name: "Preferências de cookies" });

async function open(page: Page, path = "/entrar") {
  await page.goto(path);
  await expect(notice(page)).toBeVisible();
  await settled(page);
}

/** A real interaction, so the tools that were allowed are free to load. */
async function interact(page: Page) {
  await page.keyboard.press("Shift");
}

test("the first visit shows the notice with both legal links and loads no third-party tool", async ({
  page,
}) => {
  const vendors = await watchVendors(page);
  await open(page);
  const terms = notice(page).getByRole("link", { name: "Termos de Uso" });
  const privacy = notice(page).getByRole("link", { name: "Política de Privacidade" });
  await expect(terms).toHaveAttribute("href", "/termos");
  await expect(privacy).toHaveAttribute("href", "/privacidade");
  for (const name of ["Aceitar todos", "Recusar não essenciais", "Personalizar"]) {
    await expect(notice(page).getByRole("button", { name })).toBeVisible();
  }
  await interact(page);
  await page.waitForTimeout(600);
  expect(vendors.asked).toEqual([]);
  expect(await storedChoice(page)).toBeNull();
});

test("the three buttons have the same size, so refusing is as easy as accepting", async ({
  page,
}) => {
  await open(page);
  const sizes = await Promise.all(
    ["Aceitar todos", "Recusar não essenciais", "Personalizar"].map(async (name) => {
      const button = notice(page).getByRole("button", { name });
      const box = await button.boundingBox();
      const style = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
      return { height: box!.height, style };
    }),
  );
  expect(new Set(sizes.map((size) => Math.round(size.height))).size).toBe(1);
  expect(new Set(sizes.map((size) => size.style)).size).toBe(1);
});

test("refusing keeps every optional tool off, and the choice is remembered", async ({ page }) => {
  const vendors = await watchVendors(page);
  await open(page);
  await notice(page).getByRole("button", { name: "Recusar não essenciais" }).click();
  await expect(notice(page)).toHaveCount(0);
  expect(await storedChoice(page)).toEqual({ statistics: false, marketing: false });
  await page.reload();
  await ready(page.getByLabel("E-mail"));
  await interact(page);
  await page.waitForTimeout(600);
  await expect(notice(page)).toHaveCount(0);
  expect(vendors.asked).toEqual([]);
});

test("accepting everything loads Google, Meta and Clarity", async ({ page }) => {
  const vendors = await watchVendors(page);
  await open(page);
  await notice(page).getByRole("button", { name: "Aceitar todos" }).click();
  await expect(notice(page)).toHaveCount(0);
  expect(await storedChoice(page)).toEqual(ACCEPT_ALL);
  await expect.poll(() => vendors.google() && vendors.meta() && vendors.clarity()).toBe(true);
});

test("customizing starts with everything off and statistics alone load GA4 and Clarity", async ({
  page,
}) => {
  const vendors = await watchVendors(page);
  await open(page);
  await notice(page).getByRole("button", { name: "Personalizar" }).click();
  await expect(panel(page)).toBeVisible();
  const statistics = panel(page).getByRole("switch", { name: "Estatísticas" });
  const marketing = panel(page).getByRole("switch", { name: "Marketing" });
  await expect(statistics).toHaveAttribute("aria-checked", "false");
  await expect(marketing).toHaveAttribute("aria-checked", "false");
  await statistics.click();
  await panel(page).getByRole("button", { name: "Salvar escolhas" }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(notice(page)).toHaveCount(0);
  expect(await storedChoice(page)).toEqual({ statistics: true, marketing: false });
  await expect.poll(() => vendors.google() && vendors.clarity()).toBe(true);
  await page.waitForTimeout(600);
  expect(vendors.meta()).toBe(false);
  expect(vendors.asked.some((url) => url.includes("AW-"))).toBe(false);
});

test("a choice from an old version or older than twelve months is asked again", async ({
  page,
}) => {
  await page.context().addCookies([decided(ACCEPT_ALL, 400)]);
  await open(page);
  await notice(page).getByRole("button", { name: "Recusar não essenciais" }).click();
  await expect(notice(page)).toHaveCount(0);
});

test("a valid choice keeps the notice away", async ({ page }) => {
  await page.context().addCookies([decided({ statistics: false, marketing: false })]);
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.waitForTimeout(400);
  await expect(notice(page)).toHaveCount(0);
});

test("the privacy page reopens the preferences, and turning a category off clears its cookies", async ({
  page,
}) => {
  const vendors = await watchVendors(page);
  await page.context().addCookies([decided(ACCEPT_ALL)]);
  await page.goto("/privacidade");
  const link = page.getByRole("button", { name: "Preferências de cookies" });
  await ready(link);
  await page.evaluate(() => {
    document.cookie = "_fbp=fb.1.1.1; path=/";
  });
  await link.click();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).getByRole("switch", { name: "Marketing" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await panel(page).getByRole("switch", { name: "Marketing" }).click();
  await Promise.all([
    page.waitForEvent("load"),
    panel(page).getByRole("button", { name: "Salvar escolhas" }).click(),
  ]);
  expect(await storedChoice(page)).toEqual({ statistics: true, marketing: false });
  expect(await page.evaluate(() => document.cookie)).not.toContain("_fbp");
  // Meta ran before the choice (the click was an interaction); after the reload it must not.
  vendors.asked.length = 0;
  await ready(page.getByRole("button", { name: "Preferências de cookies" }));
  await interact(page);
  await expect.poll(() => vendors.google() && vendors.clarity()).toBe(true);
  await page.waitForTimeout(600);
  expect(vendors.meta()).toBe(false);
});

test("Configurações has the same way to change the choice", async ({ page }) => {
  const user = await registerUser("cookies");
  await page.context().addCookies([decided({ statistics: false, marketing: false })]);
  await loginQuick(page, user);
  await page.goto("/configuracoes");
  const button = page.getByRole("button", { name: "Preferências de cookies" });
  await ready(button);
  await button.click();
  await expect(panel(page)).toBeVisible();
  await panel(page).getByRole("button", { name: "Aceitar todos" }).click();
  await expect(panel(page)).toHaveCount(0);
  expect(await storedChoice(page)).toEqual(ACCEPT_ALL);
});

for (const scheme of ["light", "dark"] as const) {
  test(`the notice fits the screen and the page does not scroll sideways (${scheme})`, async ({
    page,
  }) => {
    await setTheme(page, scheme);
    await open(page);
    await fitsHorizontally(page, page.locator('[data-motion="consent-banner"]'));
    await noHorizontalOverflow(page);
    await notice(page).getByRole("button", { name: "Personalizar" }).click();
    await expect(panel(page)).toBeVisible();
    await settled(page);
    await noHorizontalOverflow(page);
  });
}

test("the notice and the panel animate in", async ({ page }) => {
  const motion = await recordMotion(page);
  await page.goto("/entrar");
  await expect.poll(motion.entries).toContain("consent-banner");
  await notice(page).getByRole("button", { name: "Personalizar" }).click();
  await expect.poll(motion.entries).toContain("dialog");
});

test.describe("with less motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the notice appears and closes at once", async ({ page }) => {
    const motion = await recordMotion(page);
    await page.goto("/entrar");
    await expect(notice(page)).toBeVisible();
    await notice(page).getByRole("button", { name: "Recusar não essenciais" }).click();
    await expect(notice(page)).toHaveCount(0);
    expect(await motion.entries()).not.toContain("consent-banner");
  });
});
