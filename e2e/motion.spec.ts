import { expect, test, type Page } from "@playwright/test";

import {
  api,
  ownerWithList,
  seedNotification,
  shareList,
  updateItem,
  type TestUser,
} from "./support/api";
import { recordMotion } from "./support/motion";
import { loginQuick, ready, settled } from "./support/ui";

async function openList(page: Page) {
  const { owner, list } = await ownerWithList("movimento");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);
  await expect(page.locator("article")).toHaveCount(3);
  const actions = page
    .locator("article")
    .filter({ hasText: "Fone Bluetooth" })
    .getByRole("button", { name: "Ações" });
  await ready(actions);
  await settled(page);
  return { owner, list, actions };
}

function count(entries: string[], name: string) {
  return entries.filter((entry) => entry === name).length;
}

test.describe("with motion", () => {
  test("menus and dialogs animate in and out, and a chosen item opens its dialog at once", async ({
    page,
  }) => {
    const motion = await recordMotion(page);
    const { actions } = await openList(page);

    await motion.clear();
    await actions.click();
    await expect(page.getByRole("menu")).toBeVisible();
    await expect.poll(motion.entries).toContain("menu");
    await settled(page);

    await motion.clear();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    expect(await motion.entries()).toContain("menu");

    await actions.click();
    await expect(page.getByRole("menu")).toBeVisible();
    await settled(page);
    await motion.clear();
    await page.getByRole("menuitem", { name: "Excluir" }).click();
    const dialog = page.getByRole("dialog", { name: "Excluir item" });
    await expect(dialog).toBeVisible();
    // The menu closed without its exit, so the dialog was usable right away.
    expect(count(await motion.entries(), "menu")).toBe(0);
    await expect.poll(motion.entries).toContain("dialog");
    await settled(page);

    await motion.clear();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toHaveCount(0);
    expect(await motion.entries()).toContain("dialog");
    await expect(page.locator("[data-modal-root]")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-modal-open", "true");
  });

  test("the notices panel slides in and out", async ({ page }) => {
    const motion = await recordMotion(page);
    await openList(page);
    const bell = page.getByRole("button", { name: "Avisos" });
    await ready(bell);

    await motion.clear();
    await bell.click();
    const panel = page.getByRole("dialog", { name: "Avisos" });
    await expect(panel).toBeVisible();
    await expect.poll(motion.entries).toContain("drawer");
    await settled(page);
    const box = await panel.boundingBox();
    expect(box!.x + box!.width).toBeGreaterThanOrEqual(page.viewportSize()!.width - 1);

    await motion.clear();
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    expect(await motion.entries()).toContain("drawer");
    await expect(page.locator("[data-drawer-root]")).toHaveCount(0);
  });

  test("on phones the list sidebar slides in from the left and back out", async ({
    page,
  }, testInfo) => {
    test.skip(!testInfo.project.name.endsWith("phone"), "the sidebar is a panel only on phones");
    const motion = await recordMotion(page);
    await openList(page);
    const open = page.getByRole("button", { name: "Listas", exact: true });
    await ready(open);

    await motion.clear();
    await open.click();
    const sidebar = page.locator("[data-mobile-sidebar]");
    await expect(sidebar.getByRole("link", { name: /Casa nova/ })).toBeVisible();
    await expect.poll(motion.entries).toContain("sidebar");
    await settled(page);

    await motion.clear();
    const width = page.viewportSize()!.width;
    await page.mouse.click(width - 8, 400);
    await expect(sidebar).toHaveCount(0);
    expect(await motion.entries()).toContain("sidebar");
  });

  test("a dialog whose code is still loading slides in only once", async ({ page }) => {
    const motion = await recordMotion(page);
    await openList(page);
    const categories = page.getByRole("button", { name: "Categorias" });

    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/_next/static/chunks/**", async (route) => {
      await gate;
      await route.continue();
    });

    await motion.clear();
    await categories.click();
    await expect(page.getByRole("dialog", { name: "Carregando categorias" })).toBeVisible();
    release();
    await expect(page.getByRole("dialog", { name: "Categorias" })).toBeVisible();
    await settled(page);
    expect(count(await motion.entries(), "dialog")).toBe(1);
  });
});

async function withSubcategory(owner: TestUser, listId: string, itemId: string) {
  const parent = await api<{ id: string }>(owner.token, "POST", `/api/lists/${listId}/categories`, {
    name: "Cozinha",
  });
  const child = await api<{ id: string }>(owner.token, "POST", `/api/lists/${listId}/categories`, {
    name: "Café",
    parent_id: parent.data.id,
  });
  updateItem(itemId, { category_id: child.data.id });
}

test.describe("cards with motion", () => {
  test("the cards fade in one after the other when the list opens", async ({ page }, testInfo) => {
    const motion = await recordMotion(page);
    await openList(page);
    // On a phone the second card already starts below the screen, so nothing needs to fade.
    if (!testInfo.project.name.endsWith("phone")) {
      expect(await motion.entries()).toContain("cards");
    }
    // Fades only: nothing is left half visible or out of place.
    await expect
      .poll(() =>
        page
          .locator("[data-card-id]")
          .evaluateAll((slots) =>
            slots.map((slot) => (slot as HTMLElement).style.cssText).filter(Boolean),
          ),
      )
      .toEqual([]);
  });

  test("a new order glides the cards to their places", async ({ page }) => {
    const motion = await recordMotion(page);
    await openList(page);
    const sort = page.getByRole("combobox", { name: "Ordenação" });
    await ready(sort);

    await motion.clear();
    await sort.selectOption({ label: "Preço ↑" });
    await expect(page.locator("article h3")).toHaveText([
      "Fone Bluetooth",
      "Jogo de panelas",
      "Cafeteira Nespresso",
    ]);
    await expect.poll(motion.entries).toContain("cards");
    await settled(page);
    const transforms = await page
      .locator("[data-card-id]")
      .evaluateAll((slots) => slots.map((slot) => getComputedStyle(slot).transform));
    expect(transforms.every((value) => value === "none")).toBe(true);
  });

  test("a deleted card fades out before the others close the gap", async ({ page }) => {
    const motion = await recordMotion(page);
    const { actions } = await openList(page);
    await actions.click();
    await page.getByRole("menuitem", { name: "Excluir" }).click();
    const dialog = page.getByRole("dialog", { name: "Excluir item" });
    await settled(page);

    await motion.clear();
    await dialog.getByRole("button", { name: "Excluir" }).click();
    await expect(page.locator("article")).toHaveCount(2);
    expect(count(await motion.entries(), "cards")).toBeGreaterThanOrEqual(1);
    await settled(page);
    await expect(page.locator("article").filter({ hasText: "Fone Bluetooth" })).toHaveCount(0);
  });

  test("a category folds up with its subcategories and unfolds again", async ({ page }) => {
    const motion = await recordMotion(page);
    const { owner, list, items } = await ownerWithList("dobra");
    await withSubcategory(owner, list.id, items[0]!.id);
    await loginQuick(page, owner);
    await page.goto(`/list/${list.id}`);
    await expect(page.locator("article")).toHaveCount(3);
    const toggle = page.getByRole("button", { name: /Cozinha/, expanded: true });
    await ready(toggle);
    await settled(page);

    await motion.clear();
    await toggle.click();
    await expect(page.getByRole("button", { name: /Cozinha/, expanded: false })).toBeVisible();
    await expect(page.locator('section[data-depth="1"]')).toHaveCount(0);
    await expect(page.locator("article")).toHaveCount(2);
    expect(await motion.entries()).toContain("groups");

    await motion.clear();
    await page.getByRole("button", { name: /Cozinha/, expanded: false }).click();
    await expect(page.locator("article")).toHaveCount(3);
    await expect.poll(motion.entries).toContain("groups");
    await settled(page);
    const section = page.locator('section[data-depth="1"]');
    expect(
      await section.evaluate(({ style }) => [style.height, style.opacity, style.overflow].join("")),
    ).toBe("");
  });
});

test.describe("feedback with motion", () => {
  test("buying a gift squeezes its button, but only when it changes", async ({ page }) => {
    const motion = await recordMotion(page);
    await openList(page);
    expect(count(await motion.entries(), "buy")).toBe(0);
    const card = page.locator("article").filter({ hasText: "Fone Bluetooth" });
    const buy = card.getByRole("button", { name: "Comprar", exact: true });
    await ready(buy);

    await buy.click();
    await expect(card.getByRole("button", { name: "Comprado", exact: true })).toBeVisible();
    await expect.poll(motion.entries).toContain("buy");
  });

  test("a reserved gift's new state rises into its card on the public list", async ({ page }) => {
    const motion = await recordMotion(page);
    const { owner, list } = await ownerWithList("presente");
    const share = await shareList(owner, list.id);
    await page.goto(`/l/${share.short_code}`);
    const coffee = page.locator("article").filter({ hasText: "Cafeteira Nespresso" });
    const reserve = coffee.getByRole("button", { name: "Eu vou dar esse" });
    await ready(reserve);
    expect(count(await motion.entries(), "gift-state")).toBe(0);

    await reserve.click();
    await expect(coffee.getByText("Você reservou")).toBeVisible();
    await expect.poll(motion.entries).toContain("gift-state");
  });

  test("the lists rise in on the home page, the badge pops and a deleted list fades out", async ({
    page,
  }) => {
    const motion = await recordMotion(page);
    const { owner } = await ownerWithList("inicio");
    seedNotification(owner, { title: "Baixou", body: "O preço caiu." });
    await loginQuick(page, owner);
    await page.goto("/");
    const cards = page.getByRole("listitem").filter({ has: page.getByRole("article") });
    await expect(cards).toHaveCount(2);
    await expect(page.getByTestId("notifications-badge")).toHaveText("1");
    await expect.poll(motion.entries).toContain("lists");
    await expect.poll(motion.entries).toContain("badge");
    await settled(page);

    const mine = cards.filter({ hasText: "Minha lista" });
    const actions = mine.getByRole("button", { name: /^Ações de / });
    await ready(actions);
    await actions.click();
    await page.getByRole("menuitem", { name: "Excluir" }).click();
    await settled(page);
    await motion.clear();
    await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
    await expect(cards).toHaveCount(1);
    expect(await motion.entries()).toContain("lists");
  });
});

test.describe("totals and the sign-in demo with motion", () => {
  test("the list total runs to its new value when a gift is bought", async ({ page }) => {
    const motion = await recordMotion(page);
    await openList(page);
    const total = page.getByText("Falta comprar").locator("xpath=following-sibling::p[1]");
    await expect(total).toHaveText("R$ 1.238,40");
    const card = page.locator("article").filter({ hasText: "Fone Bluetooth" });
    const buy = card.getByRole("button", { name: "Comprar", exact: true });
    await ready(buy);

    await motion.clear();
    await buy.click();
    await expect(total).toHaveText("R$ 989,40");
    expect(await motion.entries()).toContain("count");
  });

  test("on wide screens the sample list shows a price drop and a reservation", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name.endsWith("phone"), "the sample list is only on wide screens");
    await page.goto("/entrar");
    const price = page.locator("[data-demo='price']");
    await expect(price).toHaveText("R$ 129,00");
    // The loop goes back to the old price, then drops to today's.
    await expect(price).toHaveText("R$ 159,00", { timeout: 8_000 });
    await expect(price).toHaveText("R$ 129,00", { timeout: 8_000 });
  });
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the sample list on the sign-in page stays still", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.endsWith("phone"), "the sample list is only on wide screens");
    await page.goto("/entrar");
    const price = page.locator("[data-demo='price']");
    await expect(price).toHaveText("R$ 129,00");
    await page.waitForTimeout(3_500);
    await expect(price).toHaveText("R$ 129,00");
    expect(
      await page.locator("[data-demo='free']").evaluate((el) => getComputedStyle(el).opacity),
    ).toBe("0");
  });

  test("the home page, the badge and a bought gift do not move", async ({ page }) => {
    const motion = await recordMotion(page);
    const { owner, list } = await ownerWithList("parado");
    seedNotification(owner, { title: "Baixou", body: "O preço caiu." });
    await loginQuick(page, owner);
    await page.goto("/");
    await expect(page.getByTestId("notifications-badge")).toHaveText("1");
    await expect(page.getByRole("listitem").filter({ has: page.getByRole("article") })).toHaveCount(
      2,
    );
    await page.goto(`/list/${list.id}`);
    const card = page.locator("article").filter({ hasText: "Fone Bluetooth" });
    const buy = card.getByRole("button", { name: "Comprar", exact: true });
    await ready(buy);
    await buy.click();
    await expect(card.getByRole("button", { name: "Comprado", exact: true })).toBeVisible();
    expect(await motion.entries()).toEqual([]);
  });

  test("cards do not move: sorting, folding and deleting are instant", async ({ page }) => {
    const motion = await recordMotion(page);
    const { owner, list, items } = await ownerWithList("quieto");
    await withSubcategory(owner, list.id, items[0]!.id);
    await loginQuick(page, owner);
    await page.goto(`/list/${list.id}`);
    await expect(page.locator("article")).toHaveCount(3);
    const sort = page.getByRole("combobox", { name: "Ordenação" });
    await ready(sort);
    await sort.selectOption({ label: "Preço ↑" });
    await expect(sort).toHaveValue("price_asc");
    await page.getByRole("button", { name: /Cozinha/, expanded: true }).click();
    await expect(page.locator("article")).toHaveCount(2);

    const card = page.locator("article").filter({ hasText: "Fone Bluetooth" });
    await card.getByRole("button", { name: "Ações" }).click();
    await page.getByRole("menuitem", { name: "Excluir" }).click();
    await page
      .getByRole("dialog", { name: "Excluir item" })
      .getByRole("button", { name: "Excluir" })
      .click();
    await expect(page.locator("article")).toHaveCount(1);
    expect(await motion.entries()).toEqual([]);
  });

  test("nothing animates: menus, dialogs and panels appear and leave at once", async ({ page }) => {
    const motion = await recordMotion(page);
    const { actions } = await openList(page);

    await actions.click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);

    await actions.click();
    await page.getByRole("menuitem", { name: "Excluir" }).click();
    const dialog = page.getByRole("dialog", { name: "Excluir item" });
    await expect(dialog).toBeVisible();
    const style = await dialog.evaluate((element) => {
      const computed = getComputedStyle(element);
      const root = getComputedStyle(element.parentElement!);
      return { opacity: computed.opacity, transform: computed.transform, root: root.opacity };
    });
    expect(style).toEqual({ opacity: "1", transform: "none", root: "1" });
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-modal-root]")).toHaveCount(0);

    const bell = page.getByRole("button", { name: "Avisos" });
    await bell.click();
    const panel = page.getByRole("dialog", { name: "Avisos" });
    await expect(panel).toBeVisible();
    expect(await panel.evaluate((element) => getComputedStyle(element).transform)).toBe("none");
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-drawer-root]")).toHaveCount(0);

    expect(await motion.entries()).toEqual([]);
  });
});
