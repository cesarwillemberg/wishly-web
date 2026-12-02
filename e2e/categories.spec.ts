import { expect, test, type Page } from "@playwright/test";

import { api, ownerWithList, shareList, updateItem, type TestUser } from "./support/api";
import { loginQuick, noHorizontalOverflow, ready } from "./support/ui";

type Category = { id: string; name: string; parent_id: string | null };

async function categories(user: TestUser, listId: string): Promise<Category[]> {
  const { data } = await api<{ categories: Category[] }>(
    user.token,
    "GET",
    `/api/lists/${listId}/items`,
  );
  return data.categories;
}

async function createInManager(page: Page, name: string, parent: string | null) {
  const dialog = page.getByRole("dialog", { name: "Categorias" });
  await dialog.getByLabel("Nova categoria").fill(name);
  await dialog
    .getByLabel("Dentro de")
    .selectOption({ label: parent ?? "Nenhuma (nível principal)" });
  await dialog.getByRole("button", { name: /^Criar (sub)?categoria$/ }).click();
  await expect(dialog.getByRole("listitem").filter({ hasText: name })).toHaveCount(1);
}

test("subcategories are created, shown nested, filtered, collapsed and moved up on delete", async ({
  page,
}) => {
  const { owner, list, items } = await ownerWithList("subcat");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);
  const manage = page.getByRole("button", { name: "Categorias", exact: true });
  await ready(manage);
  await manage.click();

  const dialog = page.getByRole("dialog", { name: "Categorias" });
  await ready(dialog.getByLabel("Nova categoria"));
  await createInManager(page, "Periféricos", null);
  await createInManager(page, "Mouse", "Periféricos");
  // The parent stays picked, so the next subcategory goes to the same place.
  await expect(dialog.getByLabel("Dentro de")).toHaveValue(
    (await categories(owner, list.id)).find((entry) => entry.name === "Periféricos")!.id,
  );
  await dialog.getByLabel("Nova categoria").fill("Teclado");
  await dialog.getByRole("button", { name: "Criar subcategoria" }).click();
  await expect(dialog.getByRole("listitem", { name: "Periféricos › Teclado" })).toBeVisible();
  await expect(dialog.getByRole("listitem", { name: "Periféricos › Mouse" })).toBeVisible();

  const saved = await categories(owner, list.id);
  const byName = new Map(saved.map((entry) => [entry.name, entry]));
  expect(byName.get("Mouse")!.parent_id).toBe(byName.get("Periféricos")!.id);
  updateItem(items[0]!.id, { category_id: byName.get("Mouse")!.id });
  updateItem(items[1]!.id, { category_id: byName.get("Teclado")!.id });

  await page.keyboard.press("Escape");
  await page.reload();
  const parentToggle = page.getByRole("button", { name: /Periféricos/, expanded: true });
  await expect(parentToggle).toContainText("2 itens");
  const mouseSection = page.locator('section[data-depth="1"]').filter({ hasText: "Mouse" });
  await expect(mouseSection.locator("article")).toContainText("Cafeteira Nespresso");
  await expect(page.locator("article")).toHaveCount(3);
  await noHorizontalOverflow(page);

  // Ticking a parent ticks its subcategories; each one can then be unticked alone.
  const filter = page.getByRole("button", { name: /^Filtrar categorias/ });
  await ready(filter);
  await filter.click();
  const menu = page.getByRole("menu");
  const mouseOption = menu.getByRole("menuitemcheckbox", { name: "Periféricos › Mouse" });
  await menu.getByRole("menuitemcheckbox", { name: "Periféricos", exact: true }).click();
  await expect(mouseOption).toBeChecked();
  await expect(page.locator("article")).toHaveCount(2);
  await mouseOption.click();
  await expect(mouseOption).not.toBeChecked();
  await expect(page.locator("article")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(filter).toHaveText(/\(2\)/);
  await expect(page.getByRole("button", { name: /Periféricos/, expanded: true })).toContainText(
    "1 item",
  );
  const removeParent = page.getByRole("button", {
    name: "Remover filtro Periféricos",
    exact: true,
  });
  const removeTeclado = page.getByRole("button", { name: "Remover filtro Periféricos › Teclado" });
  await expect(removeTeclado).toBeVisible();
  await noHorizontalOverflow(page);
  await removeParent.click();
  await expect(page.locator('section[data-depth="0"]')).toHaveCount(1);
  await expect(page.locator("article")).toHaveCount(1);

  await filter.click();
  await menu.getByRole("menuitemcheckbox", { name: "Sem categoria" }).click();
  await expect(page.locator("article")).toHaveCount(2);
  await menu.getByRole("menuitem", { name: "Limpar seleção" }).click();
  await expect(menu).toHaveCount(0);
  await expect(removeTeclado).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(3);

  await ready(parentToggle);
  await parentToggle.click();
  await expect(page.getByRole("button", { name: /Periféricos/, expanded: false })).toBeVisible();
  await expect(mouseSection).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByRole("button", { name: /Periféricos/, expanded: false }).click();
  await expect(page.locator("article")).toHaveCount(3);

  await manage.click();
  await ready(dialog.getByLabel("Nova categoria"));
  const teclado = dialog.getByRole("listitem", { name: "Periféricos › Teclado" });
  await teclado.getByRole("button", { name: "Editar" }).click();
  await dialog.getByLabel("Categoria pai").selectOption({ label: "Nenhuma (nível principal)" });
  await dialog.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(dialog.getByRole("listitem", { name: "Teclado", exact: true })).toBeVisible();

  page.once("dialog", (confirm) => {
    expect(confirm.message()).toContain("As subcategorias passam para o nível principal");
    void confirm.accept();
  });
  await dialog
    .getByRole("listitem", { name: "Periféricos", exact: true })
    .getByRole("button", { name: "Excluir" })
    .click();
  await expect(dialog.getByRole("listitem", { name: "Mouse", exact: true })).toBeVisible();
  await expect(dialog.getByRole("listitem", { name: /Periféricos/ })).toHaveCount(0);
  const after = await categories(owner, list.id);
  expect(after.map((entry) => [entry.name, entry.parent_id]).sort()).toEqual([
    ["Mouse", null],
    ["Teclado", null],
  ]);
});

test("the public list shows subcategories under their parent", async ({ page }) => {
  const { owner, list, items } = await ownerWithList("subpub");
  const parent = await api<Category>(owner.token, "POST", `/api/lists/${list.id}/categories`, {
    name: "Periféricos",
  });
  const child = await api<Category>(owner.token, "POST", `/api/lists/${list.id}/categories`, {
    name: "Mouse",
    parent_id: parent.data.id,
  });
  updateItem(items[0]!.id, { category_id: child.data.id });
  const shared = await shareList(owner, list.id);

  await page.goto(`/l/${shared.share_token}`);
  const parentSection = page.getByRole("region", { name: "Periféricos", exact: true });
  await expect(parentSection).toHaveAttribute("data-depth", "0");
  await expect(parentSection.locator("article")).toHaveCount(0);
  const childSection = page.getByRole("region", { name: "Mouse", exact: true });
  await expect(childSection).toHaveAttribute("data-depth", "1");
  await expect(childSection.locator("article")).toContainText("Cafeteira Nespresso");
  await expect(page.getByRole("region", { name: "Outros" }).locator("article")).toHaveCount(2);
  await noHorizontalOverflow(page);
});
