import { expect, test } from "@playwright/test";

import { api, ownerWithList, seedPrices } from "./support/api";
import { loginQuick } from "./support/ui";

test("the price history shows a chart, a summary and readable axis labels", async ({ page }) => {
  const { owner, list, items } = await ownerWithList("grafico");
  seedPrices(items[0]!.id, [649.9, 619, 629, 599.9]);
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);

  await page.getByRole("button", { name: "Histórico de preço de Cafeteira Nespresso" }).click();
  const dialog = page.getByRole("dialog", { name: "Histórico de preço de Cafeteira Nespresso" });
  await expect(dialog.locator("svg.recharts-surface")).toBeVisible();
  await expect(
    dialog.getByText("Menor: R$ 599,90 · Maior: R$ 649,90 · Agora: R$ 599,90"),
  ).toBeVisible();

  // Regression: the money labels on the vertical axis once wrapped into two lines and overlapped.
  const ticks = dialog.locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
  await expect(ticks.first()).toBeVisible();
  const lineCounts = await ticks.evaluateAll((nodes) =>
    nodes.map((n) => n.querySelectorAll("tspan").length),
  );
  expect(lineCounts.length).toBeGreaterThan(2);
  expect(lineCounts.every((count) => count === 1)).toBe(true);

  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(dialog).toHaveCount(0);
});

test("an item with no history, or a single reading, says so instead of drawing an empty chart", async ({
  page,
}) => {
  const { owner, list, items } = await ownerWithList("semhistorico");
  seedPrices(items[1]!.id, [249]);
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);

  await page.getByRole("button", { name: "Histórico de preço de Jogo de panelas" }).click();
  await expect(page.getByText("Ainda não há histórico de preço.")).toBeVisible();
  await expect(page.locator("svg.recharts-surface")).toHaveCount(0);
  await page.getByRole("button", { name: "Fechar" }).click();

  await page.getByRole("button", { name: "Histórico de preço de Fone Bluetooth" }).click();
  await expect(page.getByText("Só há uma leitura de preço até agora.")).toBeVisible();
});

test("the owner sets a budget and the reservation switches, and they are remembered", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("ajustes");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);

  await page.getByRole("button", { name: "Ajustes da lista" }).click();
  const dialog = page.getByRole("dialog", { name: "Ajustes da lista" });
  const reservations = dialog.getByRole("switch", { name: "Permitir reservas" });
  const reveal = dialog.getByRole("switch", { name: "Mostrar reservas para mim" });
  await expect(reservations).toHaveAttribute("aria-checked", "true");
  await expect(reveal).toHaveAttribute("aria-checked", "false");

  await dialog.locator("#list-budget").fill("2.500,00");
  await dialog.getByRole("combobox", { name: "Moeda do orçamento" }).selectOption("USD");
  await reveal.click();
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Comprado de US$ 2,500.00")).toBeVisible();

  const saved = await api<{
    list: { budget: number; budget_currency: string; show_reservations: boolean };
  }>(owner.token, "GET", `/api/lists/${list.id}/items`);
  expect(saved.data.list).toMatchObject({
    budget: 2500,
    budget_currency: "USD",
    show_reservations: true,
  });

  await page.reload();
  await page.getByRole("button", { name: "Ajustes da lista" }).click();
  const again = page.getByRole("dialog", { name: "Ajustes da lista" });
  await expect(again.locator("#list-budget")).toHaveValue("2500,00");
  await expect(again.getByRole("switch", { name: "Mostrar reservas para mim" })).toHaveAttribute(
    "aria-checked",
    "true",
  );

  // Empty clears the budget again.
  await again.locator("#list-budget").fill("");
  await again.getByRole("button", { name: "Salvar" }).click();
  await expect(again).toHaveCount(0);
  await expect(page.getByText(/Comprado de/)).toHaveCount(0);
});

test("a budget that is not a number is refused in the form", async ({ page }) => {
  const { owner, list } = await ownerWithList("orcamento");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);

  await page.getByRole("button", { name: "Ajustes da lista" }).click();
  const dialog = page.getByRole("dialog", { name: "Ajustes da lista" });
  await dialog.locator("#list-budget").fill("muito dinheiro");
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Informe um orçamento válido.");
  await expect(dialog).toBeVisible();
});

test("the owner renames the list from the settings dialog and the name is remembered", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("renomear");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);

  await page.getByRole("button", { name: "Ajustes da lista" }).click();
  const dialog = page.getByRole("dialog", { name: "Ajustes da lista" });
  const field = dialog.getByLabel("Nome da lista");
  await expect(field).not.toHaveValue("");
  await field.fill("  Casa   nova  ");
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Casa nova" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Casa nova" })).toBeVisible();
});

test("an empty list name is refused in the settings dialog", async ({ page }) => {
  const { owner, list } = await ownerWithList("nomevazio");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);

  await page.getByRole("button", { name: "Ajustes da lista" }).click();
  const dialog = page.getByRole("dialog", { name: "Ajustes da lista" });
  await dialog.getByLabel("Nome da lista").fill("   ");
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Informe um nome.");
  await expect(dialog).toBeVisible();
});
