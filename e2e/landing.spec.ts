import { expect, test, type Page } from "@playwright/test";

import { PASSWORD, registerUser } from "./support/api";
import { ONBOARDING_OFF, WEB_URL } from "./support/env";
import { loginQuick, noHorizontalOverflow, ready, setTheme } from "./support/ui";
import { FAQS, HERO, LANDING_FEATURES, LANDING_LINKS, SANTA, SPOTLIGHTS } from "../lib/landing.ts";
import { PASS_PRICES, PLUS_PRICES } from "../lib/plans.ts";

const title = (page: Page) => page.getByRole("heading", { level: 1, name: HERO.title });

test("without a session / is the landing page and keeps its address", async ({ page }) => {
  await page.goto("/");
  await expect(title(page)).toBeVisible();
  await expect(page).toHaveURL(`${WEB_URL}/`);

  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
  await expect(header.getByRole("link", { name: /^Criar conta/ })).toHaveAttribute(
    "href",
    "/cadastro",
  );
  await expect(
    page.getByRole("main").getByRole("link", { name: "Criar conta grátis" }).first(),
  ).toHaveAttribute("href", "/cadastro");

  // Indexable, with `/` as its address, unlike the private pages.
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /^https?:\/\/[^/]+\/?$/,
  );
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  await expect(page).toHaveTitle("Wishly: listas de desejos com foto e preço da loja");
});

test("the landing page's own route sends the visitor to /", async ({ page }) => {
  await page.goto("/inicio");
  await expect(page).toHaveURL(`${WEB_URL}/`);
  await expect(title(page)).toBeVisible();
});

test("with a session / is still the list home", async ({ page }) => {
  const user = await registerUser("landing-sessao");
  await loginQuick(page, user);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  await expect(title(page)).toHaveCount(0);
});

test("signing in from the landing page lands on the lists, not on the landing", async ({
  page,
}) => {
  const user = await registerUser("landing-entrar");
  await page.goto("/");
  const signIn = page.getByRole("banner").getByRole("link", { name: "Entrar" });
  await ready(signIn);
  await signIn.click();
  await expect(page).toHaveURL(/\/entrar$/);

  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  await expect(page).toHaveURL(`${WEB_URL}/`);
  await expect(title(page)).toHaveCount(0);
});

test("the sign-up buttons open the sign-up form", async ({ page }) => {
  await page.goto("/");
  const create = page.getByRole("main").getByRole("link", { name: "Criar conta grátis" }).first();
  await ready(create);
  await create.click();
  await expect(page).toHaveURL(/\/cadastro$/);
  await expect(page.getByRole("heading", { name: "Crie a sua conta" })).toBeVisible();
});

test("every feature is on the page, and the extension is marked as coming soon", async ({
  page,
}) => {
  await page.goto("/");
  for (const spotlight of SPOTLIGHTS) {
    await expect(page.getByRole("heading", { level: 3, name: spotlight.title })).toBeVisible();
  }
  for (const feature of LANDING_FEATURES) {
    const card = page.locator(`[data-feature="${feature.id}"]`);
    await expect(card).toContainText(feature.title);
    if (feature.soon) await expect(card).toContainText("Em breve");
    else await expect(card).not.toContainText("Em breve");
  }
  await expect(page.getByText("Em breve")).toHaveCount(1);
});

test("the secret Santa section explains the three steps and leads to the sign-up", async ({
  page,
}) => {
  await page.goto("/");
  const section = page.getByRole("region", { name: SANTA.title });
  for (const step of SANTA.steps) {
    await expect(section.getByRole("heading", { level: 3, name: step.title })).toBeVisible();
  }
  await expect(section.getByRole("link", { name: "Criar um amigo secreto" })).toHaveAttribute(
    "href",
    LANDING_LINKS.santa,
  );
});

test("the plans show the prices from lib/plans.ts and lead to the sign-up", async ({ page }) => {
  await page.goto("/");
  const free = page.getByRole("region", { name: "Grátis", exact: true });
  await expect(free).toContainText("R$ 0");
  await expect(free.getByRole("link", { name: "Criar conta grátis" })).toHaveAttribute(
    "href",
    "/cadastro",
  );

  const plus = page.getByRole("region", { name: "Wishly Plus", exact: true });
  await expect(plus).toContainText(PLUS_PRICES.monthly.label);
  await expect(plus).toContainText(PLUS_PRICES.yearly.label);
  await expect(plus).toContainText("Comece grátis e passe para o Plus quando precisar.");
  await expect(plus.getByRole("link", { name: "Assinar o Plus" })).toHaveAttribute(
    "href",
    LANDING_LINKS.plus,
  );

  await expect(page.locator('[data-pass="list"]')).toContainText(PASS_PRICES.list.label);
  await expect(page.locator('[data-pass="santa"]')).toContainText(PASS_PRICES.santa.label);
});

test("the questions open with the keyboard and are in the structured data", async ({ page }) => {
  await page.goto("/");
  const first = FAQS[0]!;
  const details = page.locator("details").filter({ hasText: first.question });
  await expect(details).not.toHaveAttribute("open");
  await details.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open", "");
  await expect(details.getByText(first.answer)).toBeVisible();

  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const faq = blocks
    .map((text) => JSON.parse(text) as unknown)
    .find(
      (data): data is { "@type": string; mainEntity: unknown[] } =>
        !Array.isArray(data) && (data as { "@type"?: string })["@type"] === "FAQPage",
    );
  expect(faq?.mainEntity).toHaveLength(FAQS.length);
});

test("the drawings are hidden from screen readers and hold no links or headings", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator('[data-reveal][aria-hidden="true"]')).toHaveCount(5);
  await expect(page.locator('[aria-hidden="true"] :is(a, h1, h2, h3, article)')).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(0);
});

for (const theme of ["light", "dark"] as const) {
  test(`the page fits the screen in the ${theme} theme`, async ({ page }) => {
    await setTheme(page, theme);
    await page.goto("/");
    await expect(title(page)).toBeVisible();
    if (theme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
    else await expect(page.locator("html")).not.toHaveClass(/dark/);
    await noHorizontalOverflow(page);
  });
}

test("with less motion every block is shown at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  // After hydration, when the fade-in would have hidden the blocks below the screen.
  await ready(page.getByRole("banner").getByRole("link", { name: "Entrar" }));
  const hidden = await page
    .locator("[data-reveal]")
    .evaluateAll(
      (blocks) => blocks.filter((block) => getComputedStyle(block).opacity !== "1").length,
    );
  expect(hidden).toBe(0);
});

test("blocks below the screen fade in and end fully shown", async ({ page }) => {
  await page.goto("/");
  await ready(page.getByRole("banner").getByRole("link", { name: "Entrar" }));
  const last = page.getByRole("heading", { name: "Sua próxima lista de presentes começa agora" });
  const opacity = () =>
    last.evaluate((element) => getComputedStyle(element.closest("[data-reveal]")!).opacity);
  // Far below the first screen, so it waits hidden until it is scrolled to.
  await expect.poll(opacity).toBe("0");
  await last.scrollIntoViewIfNeeded();
  await expect.poll(opacity).toBe("1");
});

test("without JavaScript the whole page is readable", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: ONBOARDING_OFF,
  });
  const page = await context.newPage();
  await page.goto(`${WEB_URL}/`);
  await expect(title(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Perguntas frequentes" })).toBeVisible();
  const hidden = await page
    .locator("[data-reveal]")
    .evaluateAll(
      (blocks) => blocks.filter((block) => getComputedStyle(block).opacity !== "1").length,
    );
  expect(hidden).toBe(0);
  await context.close();
});

test("robots.txt and the sitemap open the landing page to search engines", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Allow: /$");
  expect(robots).toContain("Disallow: /");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toMatch(/<loc>https?:\/\/[^<]+\/<\/loc>/);
});
