import { expect, test, type Page } from "@playwright/test";

import { ownerWithList } from "./support/api";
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

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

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
