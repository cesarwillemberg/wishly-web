import { expect, test, type Page } from "@playwright/test";

import { ownerWithList, roleInviteCode, shareList } from "./support/api";
import { loginQuick } from "./support/ui";

/**
 * Loading states: while a request is open the page shows a placeholder shaped like the content (a
 * `status` region, never an `article`), no waiting text about the server, and once the answer comes
 * the real content replaces it. Requests are held in the browser with `page.route`.
 */

function gate() {
  let release!: () => void;
  const open = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { open, release };
}

function loading(page: Page, text: string) {
  return page.getByRole("status").filter({ hasText: text });
}

test("the sign-in page has no waiting text about the server", async ({ page }) => {
  await page.goto("/entrar");
  await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();
  await expect(page.getByText(/acordar|acordando/)).toHaveCount(0);
});

test("the home page shows list placeholders until the lists arrive", async ({ page }) => {
  const { owner } = await ownerWithList("loading-home");
  await loginQuick(page, owner);
  await page.goto("/configuracoes");
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();

  const hold = gate();
  await page.route("**/api/bff/lists", async (route) => {
    await hold.open;
    await route.continue();
  });
  await page.getByRole("link", { name: "Wishly" }).first().click();

  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  await expect(loading(page, "Carregando suas listas")).toBeVisible();
  await expect(page.getByText(/Abrindo|acordando/)).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(0);

  hold.release();
  await expect(page.getByRole("link", { name: /Casa nova/ })).toBeVisible();
  await expect(loading(page, "Carregando suas listas")).toHaveCount(0);
});

test("a failed read of the lists offers to try again", async ({ page }) => {
  const { owner } = await ownerWithList("loading-error");
  await loginQuick(page, owner);
  await page.goto("/configuracoes");
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();

  // The query asks twice before it gives up (one automatic retry).
  let failures = 0;
  await page.route("**/api/bff/lists", async (route) => {
    if (failures < 2) {
      failures += 1;
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Não foi possível falar com o servidor." }),
      });
    }
    return route.continue();
  });
  await page.getByRole("link", { name: "Wishly" }).first().click();

  const retry = page.getByRole("button", { name: "Tentar de novo" });
  await expect(retry).toBeVisible();
  await retry.click();
  await expect(page.getByRole("link", { name: /Casa nova/ })).toBeVisible();
});

test("a list shows placeholders for its items until they arrive", async ({ page }) => {
  const { owner, list } = await ownerWithList("loading-items");
  await loginQuick(page, owner);
  await page.goto("/");
  const link = page.getByRole("link", { name: /Casa nova/ });
  await expect(link).toBeVisible();

  const hold = gate();
  await page.route(`**/api/bff/lists/${list.id}/items`, async (route) => {
    await hold.open;
    await route.continue();
  });
  await link.click();

  await expect(loading(page, "Carregando os itens")).toBeVisible();
  await expect(page.getByText(/Abrindo|acordando/)).toHaveCount(0);
  await expect(page.locator("article")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Casa nova" })).toBeVisible();

  hold.release();
  await expect(page.locator("article")).toHaveCount(3);
  await expect(loading(page, "Carregando os itens")).toHaveCount(0);
});

test("the access page shows rows for the members until they arrive", async ({ page }) => {
  const { owner, list } = await ownerWithList("loading-access");
  await loginQuick(page, owner);

  const hold = gate();
  await page.route(`**/api/bff/lists/${list.id}/members`, async (route) => {
    await hold.open;
    await route.continue();
  });
  await page.goto(`/list/${list.id}/acesso`);

  await expect(loading(page, "Carregando participantes")).toBeVisible();
  hold.release();
  await expect(loading(page, "Carregando participantes")).toHaveCount(0);
});

test("the bell shows placeholders, not the empty message, while it loads", async ({ page }) => {
  const { owner } = await ownerWithList("loading-bell");
  await loginQuick(page, owner);

  const hold = gate();
  await page.route("**/api/bff/notifications*", async (route) => {
    await hold.open;
    await route.continue();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Avisos" }).click();

  await expect(loading(page, "Carregando os avisos")).toBeVisible();
  await expect(page.getByText("Nenhuma queda de preço por aqui.")).toHaveCount(0);

  hold.release();
  await expect(page.getByText("Nenhuma queda de preço por aqui.")).toBeVisible();
});

test("a shared list shows placeholders until it arrives", async ({ page }) => {
  const { owner, list } = await ownerWithList("loading-public");
  const shared = await shareList(owner, list.id);
  const token = shared.share_token;
  if (!token) throw new Error("the list has no share token");

  const hold = gate();
  await page.route("**/api/public/share/**", async (route) => {
    await hold.open;
    await route.continue();
  });
  await page.goto(`/l/${token}`);

  await expect(loading(page, "Carregando a lista")).toBeVisible();
  await expect(page.locator("article")).toHaveCount(0);

  hold.release();
  await expect(page.getByRole("heading", { level: 1, name: "Casa nova" })).toBeVisible();
});

test("an invitation shows a placeholder, and a failed read can be tried again", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("loading-invite");
  const code = await roleInviteCode(owner, list.id, "viewer");

  const hold = gate();
  let failed = false;
  await page.route("**/api/public/invites/**", async (route) => {
    await hold.open;
    if (!failed) {
      failed = true;
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Não foi possível falar com o servidor." }),
      });
    }
    return route.continue();
  });
  await page.goto(`/c/${code}`);

  await expect(loading(page, "Carregando o convite")).toBeVisible();
  hold.release();

  const retry = page.getByRole("button", { name: "Tentar de novo" });
  await expect(retry).toBeVisible();
  await retry.click();
  await expect(page.getByRole("heading", { name: "Casa nova" })).toBeVisible();
});
