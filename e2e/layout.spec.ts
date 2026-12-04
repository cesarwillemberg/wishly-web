import { expect, test } from "@playwright/test";

import { CONSENT_DECIDED } from "./support/env";
import { addMember, api, ownerWithList, registerUser, seedItems, shareList } from "./support/api";
import { fitsHorizontally, loginQuick, noHorizontalOverflow, ready, settled } from "./support/ui";

const THEMES = [
  { name: "light", dark: false, background: "rgb(243, 238, 230)" },
  { name: "dark", dark: true, background: "rgb(20, 20, 20)" },
] as const;

for (const theme of THEMES) {
  test.describe(`${theme.name} theme`, () => {
    test.use({ colorScheme: theme.name });

    test("every main page follows the theme and fits the screen", async ({ page }) => {
      const { owner, list } = await ownerWithList("tema");
      const share = await shareList(owner, list.id);
      await loginQuick(page, owner);

      const pages = [
        "/",
        `/list/${list.id}`,
        `/list/${list.id}/acesso`,
        "/configuracoes",
        `/l/${share.short_code}`,
      ];
      for (const path of pages) {
        await page.goto(path);
        await expect(page.locator("main, [role=main], body").first()).toBeVisible();
        await expect(page.locator("html")).toHaveClass(theme.dark ? /dark/ : /^((?!dark).)*$/);
        const background = await page.evaluate(
          () => getComputedStyle(document.body).backgroundColor,
        );
        expect(background, `${path} background`).toBe(theme.background);
        await noHorizontalOverflow(page);
      }

      await page.context().clearCookies();
      await page.context().addCookies([CONSENT_DECIDED]);
      await page.goto("/entrar");
      await expect(page.locator("html")).toHaveClass(theme.dark ? /dark/ : /^((?!dark).)*$/);
      await noHorizontalOverflow(page);
    });

    test("the list header keeps its title, and every control stays on screen", async ({ page }) => {
      const { owner, list } = await ownerWithList("cabecalho");
      await loginQuick(page, owner);
      await page.goto(`/list/${list.id}`);

      const title = page.getByRole("heading", { name: "Casa nova", level: 1 });
      await expect(title).toBeVisible();
      // Regression: on phones the title was squeezed to zero width by the action buttons.
      const titleBox = (await title.boundingBox())!;
      expect(titleBox.width).toBeGreaterThan(60);
      await fitsHorizontally(page, title);

      for (const name of [
        "Categorias",
        "Novo item",
        "Gerenciar acesso",
        "Ajustes da lista",
        "Avisos",
      ]) {
        const control = page.getByRole(name === "Gerenciar acesso" ? "link" : "button", { name });
        await expect(control).toBeVisible();
        await fitsHorizontally(page, control);
        const box = (await control.boundingBox())!;
        // Regression: the bell was squeezed to about half its size.
        expect(box.width, `${name} width`).toBeGreaterThanOrEqual(36);
        expect(box.height, `${name} height`).toBeGreaterThanOrEqual(36);
      }
    });

    test("a viewer's list header also fits", async ({ page }) => {
      const { owner, list } = await ownerWithList("leitor");
      const bia = await registerUser("bia", "Bia Leitora");
      await addMember(owner, list.id, bia, "viewer");
      await loginQuick(page, bia);
      await page.goto(`/list/${list.id}`);
      await expect(page.getByRole("heading", { name: "Casa nova", level: 1 })).toBeVisible();
      await noHorizontalOverflow(page);
      await fitsHorizontally(page, page.getByRole("button", { name: "Avisos" }));
    });
  });
}

test("Configurações can be reached from the account menu in the list sidebar", async ({ page }) => {
  const { owner, list } = await ownerWithList("sidebar");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);

  // On phones the sidebar is a drawer behind the menu button; on wide screens it is always there.
  const drawerButton = page.getByRole("button", { name: "Listas", exact: true });
  const account = page.getByRole("button", { name: new RegExp(owner.email) });
  // The drawer button is static HTML, so a tap before React attaches does nothing: retry until open.
  await expect(async () => {
    if (!(await account.isVisible()) && (await drawerButton.isVisible())) {
      await drawerButton.click({ timeout: 2_000 });
    }
    await expect(account).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });

  // On wide screens the sidebar is in the server HTML: a click before React attaches opens nothing.
  await ready(account);
  await account.click();
  await page.getByRole("menuitem", { name: "Configurações" }).click();
  await expect(page).toHaveURL(/\/configuracoes$/);
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
});

test("Configurações can be reached from the account menu on the lists page", async ({ page }) => {
  const { owner } = await ownerWithList("menu");
  await loginQuick(page, owner);
  await page.goto("/");
  await page.getByRole("button", { name: "Conta" }).click();
  await page.getByRole("menuitem", { name: "Configurações" }).click();
  await expect(page).toHaveURL(/\/configuracoes$/);
});

test("a long list name and long item names do not push the page sideways", async ({ page }) => {
  const { owner, list } = await ownerWithList("longos");
  await api(owner.token, "PATCH", `/api/lists/${list.id}`, {
    name: "Lista com um nome muito mais comprido do que cabe em uma tela de celular de verdade",
  });
  await loginQuick(page, owner);
  for (const path of ["/", `/list/${list.id}`, `/list/${list.id}/acesso`]) {
    await page.goto(path);
    await expect(page.locator("body")).toContainText("Lista com um nome muito");
    await noHorizontalOverflow(page);
  }
});

test("a card still reading the store does not make the page scroll", async ({ page }) => {
  const { owner, list } = await ownerWithList("rolagem");
  // Enough cards before it that the pending one sits below the fold on every screen size.
  seedItems(
    list.id,
    [
      ...Array.from({ length: 6 }, (_, index) => ({ name: `Item pronto ${index + 1}`, price: 10 })),
      { name: "Buscando nome…", price: null, status: "pending" },
    ],
    owner,
  );
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);

  const card = page.locator("article").filter({ hasText: "Buscando informações…" });
  await expect(card).toHaveAttribute("aria-busy", "true");
  await ready(page.getByRole("button", { name: "Avisos" }));
  await settled(page);

  // Regression: the card's screen-reader-only text is absolutely positioned; with no positioned
  // ancestor it was placed against the document and grew it below the fixed-height list page.
  const height = await page.evaluate(() => ({
    scroll: document.scrollingElement!.scrollHeight,
    viewport: window.innerHeight,
  }));
  expect(height.scroll, "the document must not be taller than the screen").toBeLessThanOrEqual(
    height.viewport,
  );
  await page.evaluate(() => window.scrollTo(0, 9999));
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
