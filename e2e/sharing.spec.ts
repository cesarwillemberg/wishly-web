import { expect, test } from "@playwright/test";

import { API_URL, ONBOARDING_OFF, WEB_URL } from "./support/env";
import { api, listItems, ownerWithList, seedItems, shareList } from "./support/api";

const CLAIMS_KEY = "wishly_reservation_claims_v1";

test("anyone with the link sees the list, reserves a gift and can undo it in the same browser", async ({
  page,
  browser,
}) => {
  const { owner, list, items } = await ownerWithList("publica");
  const share = await shareList(owner, list.id);
  await page.goto(`/l/${share.short_code}`);

  await expect(page.getByRole("heading", { name: "Casa nova", level: 1 })).toBeVisible();
  const cards = page.locator("article");
  await expect(cards).toHaveCount(3);
  const coffee = cards.filter({ hasText: "Cafeteira Nespresso" });
  await coffee.getByRole("button", { name: "Eu vou dar esse" }).click();
  await expect(coffee.getByText("Você reservou")).toBeVisible();
  await expect(coffee.getByRole("button", { name: "Desfazer reserva" })).toBeVisible();

  // The claim that allows "desfazer" lives only in this browser, never in the address bar.
  expect(page.url()).not.toContain("claim");
  const stored = await page.evaluate((key) => localStorage.getItem(key), CLAIMS_KEY);
  expect(stored).toContain(items[0]!.id);

  await page.reload();
  await expect(coffee.getByText("Você reservou")).toBeVisible();

  // Another visitor only learns that it is taken, never by whom.
  const other = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
  const otherPage = await other.newPage();
  await otherPage.goto(`/l/${share.short_code}`);
  const taken = otherPage.locator("article").filter({ hasText: "Cafeteira Nespresso" });
  await expect(taken.getByText("Já reservado")).toBeVisible();
  await expect(taken.getByRole("button", { name: "Desfazer reserva" })).toHaveCount(0);
  await expect(taken.getByRole("button", { name: "Eu vou dar esse" })).toHaveCount(0);
  await other.close();

  // The owner does not see it either, so the surprise is kept.
  expect((await listItems(owner, list.id)).some((item) => item.reserved)).toBe(false);

  await coffee.getByRole("button", { name: "Desfazer reserva" }).click();
  await expect(coffee.getByRole("button", { name: "Eu vou dar esse" })).toBeVisible();
  const after = await page.evaluate((key) => localStorage.getItem(key), CLAIMS_KEY);
  expect(after ?? "").not.toContain(items[0]!.id);
});

test("both the short code and the long token open the shared list", async ({ page }) => {
  const { owner, list } = await ownerWithList("formas");
  const share = await shareList(owner, list.id);
  expect(share.short_code).toHaveLength(7);
  for (const id of [share.short_code!, share.share_token!]) {
    await page.goto(`/l/${id}`);
    await expect(page.getByRole("heading", { name: "Casa nova", level: 1 })).toBeVisible();
  }
});

test("a turned-off link stops working right away", async ({ page }) => {
  const { owner, list } = await ownerWithList("revogada");
  const share = await shareList(owner, list.id);
  await page.goto(`/l/${share.short_code}`);
  await expect(page.locator("article")).toHaveCount(3);

  await api(owner.token, "DELETE", `/api/lists/${list.id}/share`);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Esse link não está mais disponível" }),
  ).toBeVisible();
  await expect(page.locator("article")).toHaveCount(0);
});

test("the preview WhatsApp reads names the list, and a dead link gets a generic one", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("preview");
  const share = await shareList(owner, list.id);

  await page.goto(`/l/${share.short_code}`);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Casa nova · Wishly",
  );
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    "content",
    /Casa nova · 3 itens/,
  );

  await page.goto("/l/semlista");
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Lista compartilhada · Wishly",
  );

  await api(owner.token, "DELETE", `/api/lists/${list.id}/share`);
  await page.goto(`/l/${share.short_code}`);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Lista compartilhada · Wishly",
  );
});

test("reservations switched off by the owner are refused with a clear message", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("desligada");
  const share = await shareList(owner, list.id);
  await api(owner.token, "PATCH", `/api/lists/${list.id}/settings`, {
    reservations_enabled: false,
  });

  await page.goto(`/l/${share.short_code}`);
  await page
    .locator("article")
    .filter({ hasText: "Fone Bluetooth" })
    .getByRole("button", { name: "Eu vou dar esse" })
    .click();
  await expect(page.getByText("As reservas estão desligadas nesta lista.")).toBeVisible();
});

test("the old short links from the API still land on the right page", async ({ page }) => {
  const { owner, list } = await ownerWithList("curtos");
  const share = await shareList(owner, list.id);

  await page.goto(`${API_URL}/s/${share.short_code}`);
  await expect(page).toHaveURL(new RegExp(`${WEB_URL}/l/${share.short_code}$`));
  await expect(page.getByRole("heading", { name: "Casa nova", level: 1 })).toBeVisible();
});

test("a gift still being read shows a skeleton on the public list and can be reserved", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("publica-lendo");
  seedItems(list.id, [{ name: "Buscando nome…", price: null, status: "pending" }], owner);
  const share = await shareList(owner, list.id);
  await page.goto(`/l/${share.short_code}`);

  const card = page.locator("article").filter({ hasText: "Buscando informações…" });
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute("aria-busy", "true");
  await expect(card).toContainText("Lendo o preço…");
  await expect(card.getByRole("button", { name: "Eu vou dar esse" })).toBeVisible();
  await expect(page.locator("article")).toHaveCount(4);
});
