import { expect, test, type Page } from "@playwright/test";

import { addMember, ownerWithList, registerUser, type TestUser } from "./support/api";
import { CONSENT_DECIDED, WEB_URL } from "./support/env";
import { loginQuick, ready } from "./support/ui";

// Every other spec starts with onboarding turned off (ONBOARDING_OFF in support/env.ts).
test.use({ storageState: { cookies: [CONSENT_DECIDED], origins: [] } });

const popover = (page: Page) => page.locator(".driver-popover");
const title = (page: Page) => page.locator(".driver-popover-title");

function stateKey(user: TestUser) {
  return `wishly_onboarding_v1:${user.id}`;
}

/** Marks tours as already seen, so they do not cover what a test is about. */
async function seenTours(page: Page, user: TestUser, tours: ("home" | "list")[]) {
  await page.goto("/entrar");
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
    stateKey(user),
    JSON.stringify({ toursSeen: tours }),
  ] as const);
}

async function storedState(page: Page, user: TestUser) {
  const raw = await page.evaluate((key) => localStorage.getItem(key), stateKey(user));
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
}

/** Color a CSS variable resolves to, in the same format as getComputedStyle. */
async function themeColor(page: Page, variable: string) {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, variable);
}

test("a new account sees the home tour once, in the site's colors and fonts", async ({ page }) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __cspViolations: string[] }).__cspViolations = seen;
    document.addEventListener("securitypolicyviolation", (event) => {
      seen.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  const user = await registerUser("tour");
  await loginQuick(page, user);
  await page.goto("/");

  await expect(title(page)).toHaveText("Boas-vindas ao Wishly");
  await expect(page.locator(".driver-popover-progress-text")).toHaveText(/^1 de \d$/);
  const look = await popover(page).evaluate((element) => {
    const style = getComputedStyle(element);
    const heading = getComputedStyle(element.querySelector(".driver-popover-title")!);
    return {
      background: style.backgroundColor,
      font: style.fontFamily,
      heading: heading.fontFamily,
    };
  });
  expect(look.background).toBe(await themeColor(page, "--cream"));
  expect(look.font.toLowerCase()).toContain("outfit");
  expect(look.heading.toLowerCase()).toContain("fraunces");

  await popover(page).getByRole("button", { name: "Próximo" }).click();
  await expect(title(page)).toHaveText("Comece por uma lista");
  await expect(popover(page).getByRole("button", { name: "Voltar" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);
  expect(await storedState(page, user)).toMatchObject({
    toursSeen: ["home"],
    tourCompleted: false,
  });
  expect(
    await page.evaluate(() => (window as unknown as { __cspViolations: string[] }).__cspViolations),
  ).toEqual([]);

  // Closed early still counts as seen: it does not start again on its own.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Primeiros passos" })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(popover(page)).toHaveCount(0);
});

test("the checklist ticks itself, can be dismissed and comes back from the account menu", async ({
  page,
}) => {
  const user = await registerUser("passos");
  await seenTours(page, user, ["home", "list"]);
  await loginQuick(page, user);
  await page.goto("/");

  const card = page.getByRole("region", { name: "Primeiros passos" });
  await expect(card.getByText("0 de 5")).toBeVisible();
  const create = card.getByRole("button", { name: /Crie sua primeira lista/ });
  await ready(create);
  await create.click();
  const dialog = page.getByRole("dialog", { name: "Nova lista" });
  await dialog.getByLabel("Nome da lista").fill("Aniversário");
  await dialog.getByRole("button", { name: "Criar" }).click();
  await expect(card.getByText("1 de 5")).toBeVisible();
  await expect(card.getByText(/Crie sua primeira lista \(concluído\)/)).toBeAttached();
  await expect(card.getByRole("link", { name: /Adicione um item pelo link/ })).toHaveAttribute(
    "href",
    /^\/list\//,
  );

  await card.getByRole("button", { name: "Dispensar" }).click();
  await expect(page.getByRole("heading", { name: "Primeiros passos" })).toHaveCount(0);
  await page.reload();
  // "Minha lista", which every account starts with, and the new one.
  await expect(page.locator("article")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "Primeiros passos" })).toHaveCount(0);

  const account = page.getByRole("button", { name: "Conta" });
  await ready(account);
  await account.click();
  await page.getByRole("menuitem", { name: "Primeiros passos" }).click();
  await expect(page.getByRole("heading", { name: "Primeiros passos" })).toBeVisible();
});

test("the list tour follows the role and finishing it ticks the checklist", async ({
  page,
  browser,
}) => {
  const { owner, list } = await ownerWithList("tour-dono");
  await seenTours(page, owner, ["home"]);
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);

  await expect(title(page)).toHaveText("Adicione pelo link");
  await expect(page.locator(".driver-popover-progress-text")).toHaveText("1 de 6");
  const steps = [
    "Adicione pelo link",
    "Organize com categorias",
    "Encontre rápido",
    "Compartilhe",
    "Ajustes da lista",
    "Avisos de preço",
  ];
  for (const [index, expected] of steps.entries()) {
    await expect(title(page)).toHaveText(expected);
    const last = index === steps.length - 1;
    await popover(page)
      .getByRole("button", { name: last ? "Concluir" : "Próximo" })
      .click();
  }
  await expect(popover(page)).toHaveCount(0);
  expect(await storedState(page, owner)).toMatchObject({ tourCompleted: true });

  // Someone who can only look gets the steps that apply to them.
  const viewer = await registerUser("tour-leitora");
  await addMember(owner, list.id, viewer, "viewer");
  const context = await browser.newContext({
    baseURL: WEB_URL,
    storageState: { cookies: [CONSENT_DECIDED], origins: [] },
  });
  const viewerPage = await context.newPage();
  await seenTours(viewerPage, viewer, ["home"]);
  await loginQuick(viewerPage, viewer);
  await viewerPage.goto(`/list/${list.id}`);
  await expect(title(viewerPage)).toHaveText("Encontre rápido");
  await expect(viewerPage.locator(".driver-popover-progress-text")).toHaveText("1 de 3");
  await context.close();
});

test("Ver tour in the account menu starts the tour again", async ({ page }, testInfo) => {
  const { owner, list } = await ownerWithList("rever");
  await seenTours(page, owner, ["home", "list"]);
  await loginQuick(page, owner);

  await page.goto("/");
  await expect(page.locator("article")).toHaveCount(2);
  const account = page.getByRole("button", { name: "Conta" });
  await ready(account);
  await account.click();
  await page.getByRole("menuitem", { name: "Ver tour" }).click();
  await expect(title(page)).toHaveText("Boas-vindas ao Wishly");
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);

  await page.goto(`/list/${list.id}`);
  await expect(page.locator("article")).toHaveCount(3);
  if (testInfo.project.name.endsWith("phone")) {
    const drawer = page.getByRole("button", { name: "Listas" });
    await ready(drawer);
    await drawer.click();
  }
  const sidebarAccount = page.getByRole("button", { name: new RegExp(owner.email) }).last();
  await ready(sidebarAccount);
  await sidebarAccount.click();
  await page.getByRole("menuitem", { name: "Ver tour" }).click();
  await expect(title(page)).toHaveText("Adicione pelo link");
  // On phones the drawer holding the menu closed first, so its links are gone.
  if (testInfo.project.name.endsWith("phone")) {
    await expect(page.locator('nav a[aria-current="page"]:visible')).toHaveCount(0);
  }
});
