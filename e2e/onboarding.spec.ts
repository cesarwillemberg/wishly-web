import { expect, test, type Page } from "@playwright/test";

import { addMember, api, ownerWithList, registerUser, type TestUser } from "./support/api";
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
async function seenTours(
  page: Page,
  user: TestUser,
  tours: ("home" | "list")[],
  extra: Record<string, unknown> = {},
) {
  await page.goto("/entrar");
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
    stateKey(user),
    JSON.stringify({ toursSeen: tours, ...extra }),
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
  // Pending items are buttons that start a tutorial; none is a plain link to the page any more.
  await expect(card.getByRole("button", { name: /Adicione um item pelo link/ })).toBeVisible();
  await expect(card.getByRole("link")).toHaveCount(0);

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

/** A dialog of the site; the tour popover is a `role="dialog"` too, often with the same title. */
const siteDialog = (page: Page, name: string) =>
  page.locator(`[role="dialog"][aria-modal="true"][aria-label="${name}"]`);
const next = (page: Page) => popover(page).getByRole("button", { name: "Próximo" });
const back = (page: Page) => popover(page).getByRole("button", { name: "Voltar" });
const finish = (page: Page) => popover(page).getByRole("button", { name: "Concluir" });

/** A category with this name in every list of the account, whichever one the checklist opens. */
async function categoryEverywhere(user: TestUser, name: string) {
  const { data } = await api<{ lists: { id: string }[] }>(user.token, "GET", "/api/lists");
  for (const entry of data.lists) {
    await api(user.token, "POST", `/api/lists/${entry.id}/categories`, { name });
  }
}

async function openChecklistItem(page: Page, name: RegExp) {
  await page.goto("/");
  const card = page.getByRole("region", { name: "Primeiros passos" });
  const row = card.getByRole("button", { name });
  await ready(row);
  await row.click();
}

test("the add-item tutorial walks through the form and saves nothing", async ({ page }) => {
  const { owner } = await ownerWithList("tut-item");
  await seenTours(page, owner, ["home", "list"]);
  await loginQuick(page, owner);
  await openChecklistItem(page, /Adicione um item pelo link/);

  await expect(page).toHaveURL(/\/list\/[^/]+$/);
  await expect(title(page)).toHaveText("Novo item");
  const dialog = siteDialog(page, "Novo item");
  await expect(dialog).toHaveCount(0);
  const cards = await page.locator("article").count();

  await next(page).click();
  await expect(title(page)).toHaveText("Link do produto");
  await expect(dialog).toBeVisible();
  // Inside a dialog the field can be used while the tutorial points at it.
  await dialog.getByLabel("Link do produto").fill("https://loja.example/produto");
  await next(page).click();
  await expect(title(page)).toHaveText("Categoria");
  await next(page).click();
  await expect(title(page)).toHaveText("Adicionar à lista");
  await finish(page).click();

  await expect(popover(page)).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(cards);
  // A tutorial teaches one thing; it does not tick "Faça o tour".
  expect((await storedState(page, owner))?.tourCompleted).not.toBe(true);
});

test("the categories tutorial opens the manager, goes back and closes it", async ({ page }) => {
  const { owner } = await ownerWithList("tut-cat");
  await categoryEverywhere(owner, "Cozinha");
  await seenTours(page, owner, ["home", "list"]);
  await loginQuick(page, owner);
  await openChecklistItem(page, /Organize com categorias/);

  await expect(page).toHaveURL(/\/list\/[^/]+$/);
  await expect(title(page)).toHaveText("Categorias");
  const dialog = siteDialog(page, "Categorias");
  await expect(dialog).toHaveCount(0);

  await next(page).click();
  await expect(title(page)).toHaveText("Nova categoria");
  await expect(dialog).toBeVisible();
  await next(page).click();
  await expect(title(page)).toHaveText("Dentro de");
  await next(page).click();
  await expect(title(page)).toHaveText("Suas categorias");
  await next(page).click();
  await expect(title(page)).toHaveText("Filtrar por categoria");
  await expect(dialog).toHaveCount(0);

  // Going back opens the manager again.
  await back(page).click();
  await expect(title(page)).toHaveText("Suas categorias");
  await expect(dialog).toBeVisible();
  await next(page).click();
  await expect(title(page)).toHaveText("Filtrar por categoria");
  await finish(page).click();
  await expect(popover(page)).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
});

test("closing a tutorial inside a dialog closes the dialog too", async ({ page }) => {
  const { owner } = await ownerWithList("tut-fechar");
  await seenTours(page, owner, ["home", "list"]);
  await loginQuick(page, owner);
  await openChecklistItem(page, /Adicione um item pelo link/);

  await next(page).click();
  const dialog = siteDialog(page, "Novo item");
  await expect(dialog).toBeVisible();
  await popover(page).getByRole("button", { name: "Fechar tour" }).click();
  await expect(popover(page)).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  // The page is usable again: nothing keeps a lock or an overlay.
  await expect(page.locator("html")).not.toHaveAttribute("data-modal-open", "true");
});

test("the sharing tutorial goes to the access page and shows the owner's sections", async ({
  page,
}) => {
  const { owner } = await ownerWithList("tut-acesso");
  await seenTours(page, owner, ["home", "list"]);
  await loginQuick(page, owner);
  await openChecklistItem(page, /Compartilhe ou convide alguém/);

  await expect(page).toHaveURL(/\/list\/[^/]+\/acesso$/);
  await expect(title(page)).toHaveText("Convidar por e-mail");
  await next(page).click();
  await expect(title(page)).toHaveText("Links de convite");
  await next(page).click();
  await expect(title(page)).toHaveText("Compartilhamento público");
  await finish(page).click();
  await expect(popover(page)).toHaveCount(0);
});

test("a person who only participates gets the members version from Ver tour", async ({
  browser,
}) => {
  const { owner, list } = await ownerWithList("tut-part");
  const guest = await registerUser("tut-convidada");
  await addMember(owner, list.id, guest, "editor");
  const context = await browser.newContext({
    baseURL: WEB_URL,
    storageState: { cookies: [CONSENT_DECIDED], origins: [] },
  });
  const page = await context.newPage();
  await seenTours(page, guest, ["home", "list"]);
  await loginQuick(page, guest);

  await page.goto(`/list/${list.id}/acesso`);
  // Nothing starts by itself on this page.
  await page.waitForTimeout(1500);
  await expect(popover(page)).toHaveCount(0);
  const account = page.getByRole("button", { name: "Conta" });
  await ready(account);
  await account.click();
  await page.getByRole("menuitem", { name: "Ver tour" }).click();
  await expect(title(page)).toHaveText("Participantes");
  await next(page).click();
  await expect(title(page)).toHaveText("Sair da lista");
  await finish(page).click();
  await expect(popover(page)).toHaveCount(0);
  await context.close();
});

test("finished items can be done again from the checklist", async ({ page }) => {
  const { owner } = await ownerWithList("tut-refazer");
  await seenTours(page, owner, ["home", "list"], { tourCompleted: true, categoriesUsed: true });
  await loginQuick(page, owner);
  await page.goto("/");

  const card = page.getByRole("region", { name: "Primeiros passos" });
  await expect(card.getByText("4 de 5")).toBeVisible();
  const redoTour = card.getByRole("button", { name: "Refazer: Faça o tour" });
  await ready(redoTour);
  await redoTour.click();
  await expect(title(page)).toHaveText("Boas-vindas ao Wishly");
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);

  await card.getByRole("button", { name: "Refazer: Organize com categorias" }).click();
  await expect(page).toHaveURL(/\/list\/[^/]+$/);
  await expect(title(page)).toHaveText("Categorias");
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);
  // Doing it again does not change what is ticked.
  expect(await storedState(page, owner)).toMatchObject({
    categoriesUsed: true,
    tourCompleted: true,
  });
});
