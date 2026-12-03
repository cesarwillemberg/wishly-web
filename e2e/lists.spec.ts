import { expect, test, type Page } from "@playwright/test";

import {
  createList,
  listItems,
  ownerWithList,
  registerUser,
  seedItems,
  unique,
  updateItem,
} from "./support/api";
import { loginQuick, ready } from "./support/ui";

const newListButton = (page: Page) => page.getByRole("button", { name: /^Nova( lista)?$/ });

test("a person creates, renames and deletes a list", async ({ page }) => {
  const user = await registerUser("listas");
  await loginQuick(page, user);
  const name = unique("Viagem");
  const renamed = `${name} editada`;

  await page.goto("/");
  await newListButton(page).click();
  await page.getByLabel("Nome da lista").fill(name);
  await page.getByRole("button", { name: "Criar", exact: true }).click();
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card).toBeVisible();

  await card.getByRole("button", { name: /^Ações de / }).click();
  await page.getByRole("menuitem", { name: "Renomear" }).click();
  await page.getByLabel("Nome da lista").fill(renamed);
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  const renamedCard = page.getByRole("listitem").filter({ hasText: renamed });
  await expect(renamedCard).toBeVisible();

  await renamedCard.getByRole("button", { name: /^Ações de / }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: renamed })).toHaveCount(0);
});

test("items can be edited, marked as bought and deleted", async ({ page }) => {
  const { owner, list } = await ownerWithList("itens");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);
  const cards = page.locator("article");
  await expect(cards).toHaveCount(3);

  const card = cards.filter({ hasText: "Fone Bluetooth" });
  await card.getByRole("button", { name: "Ações" }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  const dialog = page.getByRole("dialog", { name: "Editar item" });
  await dialog.locator("#item-name").fill("Fone sem fio");
  await dialog.locator("#item-note").fill("Preto, de preferência");
  await dialog.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(cards.filter({ hasText: "Fone sem fio" })).toContainText("Preto, de preferência");

  const edited = cards.filter({ hasText: "Fone sem fio" });
  await edited.getByRole("button", { name: "Comprar", exact: true }).click();
  await expect(edited.getByRole("button", { name: "Comprado", exact: true })).toBeVisible();

  await edited.getByRole("button", { name: "Ações" }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  await page
    .getByRole("dialog", { name: "Excluir item" })
    .getByRole("button", { name: "Excluir" })
    .click();
  await expect(cards).toHaveCount(2);
  await expect(page.getByText("Fone sem fio")).toHaveCount(0);
});

test("search, priority, sorting and hiding bought items narrow the grid", async ({ page }) => {
  const { owner, list, items } = await ownerWithList("filtros");
  updateItem(items[0]!.id, { priority: "muito" });
  updateItem(items[2]!.id, { purchased: 1 });
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);
  const cards = page.locator("article");
  await expect(cards).toHaveCount(3);

  await page.getByPlaceholder("Buscar nome, loja ou nota").fill("panelas");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Jogo de panelas");
  await page.getByPlaceholder("Buscar nome, loja ou nota").fill("");

  const priority = page.getByRole("combobox", { name: "Prioridade" });
  await ready(priority);
  await priority.selectOption({ label: "Quero muito" });
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Cafeteira Nespresso");
  await priority.selectOption({ label: "Todas" });
  await expect(cards).toHaveCount(3);

  const hideBought = page.getByRole("switch", { name: "Ocultar comprados" });
  await expect(hideBought).toHaveAttribute("aria-checked", "false");
  await hideBought.click();
  await expect(hideBought).toHaveAttribute("aria-checked", "true");
  await expect(cards).toHaveCount(2);
  // The text is the switch's label, so it toggles too.
  await page.getByText("Ocultar comprados", { exact: true }).click();
  await expect(hideBought).toHaveAttribute("aria-checked", "false");
  await expect(cards).toHaveCount(3);

  // On wide screens the switch sits on the sort's row, so many category chips never push it down.
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    const sortBox = await page.getByRole("combobox", { name: "Ordenação" }).boundingBox();
    const switchBox = await hideBought.boundingBox();
    expect(
      Math.abs(sortBox!.y + sortBox!.height / 2 - (switchBox!.y + switchBox!.height / 2)),
    ).toBeLessThan(4);
  }

  await page.getByRole("combobox", { name: "Ordenação" }).selectOption({ label: "Nome" });
  await expect(cards.locator("h3")).toHaveText([
    "Cafeteira Nespresso",
    "Fone Bluetooth",
    "Jogo de panelas",
  ]);
  await expect(page.getByText("A ordenação manual está desligada")).toBeVisible();
});

test("dragging a card over its neighbour in Manual order is saved", async ({ page }) => {
  const { owner, list } = await ownerWithList("ordem");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);
  const handles = page.locator("article [aria-roledescription='sortable']");
  await expect(handles).toHaveCount(3);

  // Neighbours: on a phone the cards are stacked and tall, so only adjacent ones fit on screen.
  await handles.nth(0).evaluate((el) => el.scrollIntoView({ block: "start" }));
  const source = (await handles.nth(0).boundingBox())!;
  const target = (await handles.nth(1).boundingBox())!;
  const viewportHeight = page.viewportSize()!.height;
  const from = { x: source.x + source.width / 2, y: source.y + source.height / 2 };
  // The mouse cannot go below the screen, so aim at the part of the neighbour that is visible.
  const to = {
    x: target.x + target.width / 2,
    y: Math.min(target.y + target.height / 2, viewportHeight - 24),
  };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, from.y + 10, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 25 });
  await page.waitForTimeout(150);
  await page.mouse.up();

  await expect
    .poll(async () => (await listItems(owner, list.id)).map((item) => item.name), {
      timeout: 15_000,
    })
    .toEqual(["Fone Bluetooth", "Cafeteira Nespresso", "Jogo de panelas"]);

  await page.reload();
  await expect(page.locator("article h3")).toHaveText([
    "Fone Bluetooth",
    "Cafeteira Nespresso",
    "Jogo de panelas",
  ]);
});
test("an item that is still being read updates by itself when the price arrives", async ({
  page,
}) => {
  const owner = await registerUser("pendente");
  const { id } = await createList(owner, "Lendo preços");
  const [item] = seedItems(id, [{ name: "Item novo", price: null, status: "pending" }], owner);
  await loginQuick(page, owner);
  await page.goto(`/list/${id}`);
  await expect(page.locator("article").filter({ hasText: "Item novo" })).toContainText(
    "Lendo o preço",
  );

  updateItem(item!.id, { price: 120, status: "ok" });
  await expect(page.locator("article").filter({ hasText: "Item novo" })).toContainText(
    "R$ 120,00",
    {
      timeout: 20_000,
    },
  );
});

test("a card still being read shows a skeleton and keeps its controls", async ({ page }) => {
  const owner = await registerUser("esqueleto");
  const { id } = await createList(owner, "Lendo a loja");
  const [item] = seedItems(id, [{ name: "Buscando nome…", price: null, status: "pending" }], owner);
  updateItem(item!.id, { message: "Lendo a página da loja…" });
  await loginQuick(page, owner);
  await page.goto(`/list/${id}`);

  const card = page.locator("article").filter({ hasText: "Buscando informações…" });
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute("aria-busy", "true");
  await expect(card.locator("h3")).toHaveText("Buscando nome…");
  await expect(card.locator("h3 a")).toHaveCount(0);
  await expect(card.getByText("Lendo a página da loja…")).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Comprar" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Ações" })).toBeVisible();

  updateItem(item!.id, { name: "Fone sem fio", price: 249.9, status: "ok", message: null });
  const done = page.locator("article").filter({ hasText: "Fone sem fio" });
  await expect(done).toContainText("R$ 249,90", { timeout: 20_000 });
  await expect(done).not.toHaveAttribute("aria-busy", "true");
  await expect(done.getByText("Buscando informações…")).toHaveCount(0);
  await expect(done.getByRole("link", { name: "Fone sem fio" })).toBeVisible();
});

test("an empty list shows an icon, a title and a hint apart from the filters", async ({ page }) => {
  const owner = await registerUser("vazia");
  const list = await createList(owner, "Lista vazia");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);
  const title = page.getByText("Nenhum item ainda", { exact: true });
  await expect(title).toBeVisible();
  await expect(page.getByText("Cole o link de um produto para começar.")).toBeVisible();
  const box = title.locator("xpath=..");
  await expect(box.locator("svg")).toBeVisible();
  const search = await page.getByPlaceholder(/Buscar/).boundingBox();
  const empty = await box.boundingBox();
  expect(empty!.y - (search!.y + search!.height)).toBeGreaterThanOrEqual(16);
  await page.screenshot({ path: "e2e/.tmp/empty-state.png" });
});
