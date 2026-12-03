import { expect, test, type Locator, type Page } from "@playwright/test";

import { api, registerUser, seedNotification, type TestUser } from "./support/api";
import { loginQuick, noHorizontalOverflow, ready, settled } from "./support/ui";

/**
 * Notifications: the bell counter, the side panel and the /notificacoes page share one state that the
 * API keeps, so every action must survive a reload and stay private to its owner.
 */
async function withNotes(prefix: string, titles: string[]) {
  const user = await registerUser(prefix);
  for (const title of titles) seedNotification(user, { title, body: `Detalhe de ${title}` });
  return user;
}

function row(scope: Page | Locator, title: string) {
  return scope.getByRole("listitem").filter({ hasText: title });
}

async function counts(user: TestUser) {
  const { data } = await api<{ unread: number; trash_count: number }>(
    user.token,
    "GET",
    "/api/notifications",
  );
  return { unread: data.unread, trash: data.trash_count };
}

async function openPanel(page: Page) {
  const bell = page.getByRole("button", { name: /^Avisos/ });
  await ready(bell);
  await bell.click();
  const panel = page.getByRole("dialog", { name: "Avisos" });
  await expect(panel).toBeVisible();
  return panel;
}

test("the badge counts unread notifications and follows every change", async ({ page }) => {
  const user = await withNotes("badge", ["Aviso A", "Aviso B", "Aviso C"]);
  await loginQuick(page, user);
  await page.goto("/");

  const badge = page.getByTestId("notifications-badge");
  await expect(badge).toHaveText("3");
  await expect(page.getByRole("button", { name: "Avisos, 3 sem ler" })).toBeVisible();

  const panel = await openPanel(page);
  await row(panel, "Aviso A")
    .getByRole("button", { name: /^Marcar como lida/ })
    .click();
  await expect(badge).toHaveText("2");

  await row(panel, "Aviso B")
    .getByRole("button", { name: /^Excluir/ })
    .click();
  await expect(badge).toHaveText("1");
  await expect(row(panel, "Aviso B")).toHaveCount(0);

  await panel.getByRole("button", { name: "Marcar todas como lidas" }).click();
  await expect(badge).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Avisos", exact: true })).toBeVisible();
  expect(await counts(user)).toEqual({ unread: 0, trash: 1 });

  await page.reload();
  await expect(page.getByRole("button", { name: "Avisos", exact: true })).toBeVisible();
  await expect(page.getByTestId("notifications-badge")).toHaveCount(0);
});

test("a new notification shows up in the badge without reloading", async ({ page }) => {
  const user = await withNotes("chega", ["Primeiro"]);
  await loginQuick(page, user);
  await page.goto("/");
  await expect(page.getByTestId("notifications-badge")).toHaveText("1");
  seedNotification(user, { title: "Segundo", body: "Chegou agora" });
  // Returning to the tab asks again.
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByTestId("notifications-badge")).toHaveText("2", { timeout: 15_000 });
});

test("the side panel opens from the right, lists the newest first and closes three ways", async ({
  page,
}) => {
  const user = await withNotes("painel", ["Mais antigo", "Mais novo"]);
  await loginQuick(page, user);
  await page.goto("/");
  const panel = await openPanel(page);
  await expect(row(panel, "Mais novo")).toBeVisible();

  const titles = await panel.getByRole("listitem").locator("p.font-semibold").allTextContents();
  expect(titles.map((text) => text.replace("(não lida)", "").trim())).toEqual([
    "Mais novo",
    "Mais antigo",
  ]);
  await settled(page);
  const box = await panel.boundingBox();
  const width = page.viewportSize()!.width;
  expect(box!.x + box!.width).toBeGreaterThanOrEqual(width - 1);
  await noHorizontalOverflow(page);
  await expect(panel.getByRole("link", { name: "Ver todos os avisos" })).toHaveAttribute(
    "href",
    "/notificacoes",
  );

  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);

  await openPanel(page);
  await page.getByRole("button", { name: "Fechar avisos" }).click();
  await expect(page.getByRole("dialog", { name: "Avisos" })).toHaveCount(0);

  await openPanel(page);
  await page.mouse.click(5, 300);
  await expect(page.getByRole("dialog", { name: "Avisos" })).toHaveCount(0);
  // Closing did not mark anything as read.
  expect((await counts(user)).unread).toBe(2);
});

test("the panel has an empty state, and the page link leads to the full page", async ({ page }) => {
  const user = await registerUser("painel-vazio");
  await loginQuick(page, user);
  await page.goto("/");
  const panel = await openPanel(page);
  await expect(panel.getByText("Nenhuma queda de preço por aqui.")).toBeVisible();
  await panel.getByRole("link", { name: "Ver todos os avisos" }).click();
  await expect(page).toHaveURL(/\/notificacoes$/);
  await expect(page.getByRole("heading", { name: "Avisos", level: 1 })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Avisos" })).toHaveCount(0);
});

test("deleting can be undone, and the page keeps trash, restore and permanent removal", async ({
  page,
}) => {
  const user = await withNotes("lixeira", ["Café", "Chaleira", "Torradeira"]);
  await loginQuick(page, user);
  await page.goto("/notificacoes");
  await expect(page.getByRole("heading", { name: "Avisos", level: 1 })).toBeVisible();
  const list = page.getByRole("tabpanel");
  await expect(row(list, "Café")).toBeVisible();

  // Delete, then undo from the message.
  await row(list, "Café")
    .getByRole("button", { name: /^Excluir/ })
    .click();
  await expect(row(list, "Café")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "movido para a lixeira" })).toBeVisible();
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(row(list, "Café")).toBeVisible();

  // Delete two, then look at the trash.
  await row(list, "Café")
    .getByRole("button", { name: /^Excluir/ })
    .click();
  await expect(row(list, "Café")).toHaveCount(0);
  await row(list, "Chaleira")
    .getByRole("button", { name: /^Excluir/ })
    .click();
  await expect(row(list, "Chaleira")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: /Lixeira/ })).toContainText("2");

  await page.getByRole("tab", { name: /Lixeira/ }).click();
  await expect(row(list, "Chaleira")).toBeVisible();
  await expect(row(list, "Café")).toBeVisible();
  await expect(row(list, "Torradeira")).toHaveCount(0);
  // The most recently deleted comes first.
  await expect(list.getByRole("listitem").first()).toContainText("Chaleira");
  await expect(list.getByRole("listitem").first()).toContainText("Excluído em");

  // Restore one.
  await row(list, "Café")
    .getByRole("button", { name: /^Restaurar/ })
    .click();
  await expect(row(list, "Café")).toHaveCount(0);
  await page.getByRole("tab", { name: "Todas" }).click();
  await expect(row(list, "Café")).toBeVisible();

  // Remove the other for good, after a confirmation that can be cancelled.
  await page.getByRole("tab", { name: /Lixeira/ }).click();
  await row(list, "Chaleira")
    .getByRole("button", { name: /^Excluir definitivamente/ })
    .click();
  const confirm = page.getByRole("dialog", { name: "Confirmar ação" });
  await expect(confirm).toContainText("não poderá ser restaurado");
  await confirm.getByRole("button", { name: "Cancelar" }).click();
  await expect(row(list, "Chaleira")).toBeVisible();
  await row(list, "Chaleira")
    .getByRole("button", { name: /^Excluir definitivamente/ })
    .click();
  await page
    .getByRole("dialog", { name: "Confirmar ação" })
    .getByRole("button", { name: "Excluir definitivamente" })
    .click();
  await expect(page.getByRole("dialog", { name: "Confirmar ação" })).toHaveCount(0);
  await expect(page.getByText("A lixeira está vazia.")).toBeVisible();

  expect((await counts(user)).trash).toBe(0);
  await page.reload();
  await page.getByRole("tab", { name: "Todas" }).click();
  await expect(row(page.getByRole("tabpanel"), "Café")).toBeVisible();
  await expect(row(page.getByRole("tabpanel"), "Chaleira")).toHaveCount(0);
});

test("the tabs split unread from read, and mark-all-read keeps them in step", async ({ page }) => {
  const user = await withNotes("abas", ["Um", "Dois", "Tres"]);
  await loginQuick(page, user);
  await page.goto("/notificacoes");
  const list = page.getByRole("tabpanel");
  await expect(row(list, "Um")).toBeVisible();

  await row(list, "Um")
    .getByRole("button", { name: /^Marcar como lida/ })
    .click();
  await page.getByRole("tab", { name: /Não lidas/ }).click();
  await expect(row(list, "Um")).toHaveCount(0);
  await expect(row(list, "Dois")).toBeVisible();
  await expect(page.getByRole("tab", { name: /Não lidas/ })).toContainText("2");

  await page.getByRole("tab", { name: "Lidas", exact: true }).click();
  await expect(row(list, "Um")).toBeVisible();
  await expect(row(list, "Dois")).toHaveCount(0);

  await page.getByRole("button", { name: "Marcar todas como lidas" }).click();
  await expect(page.getByRole("button", { name: "Marcar todas como lidas" })).toBeDisabled();
  await expect(row(list, "Dois")).toBeVisible();
  await page.getByRole("tab", { name: /Não lidas/ }).click();
  await expect(page.getByText("Tudo em dia.")).toBeVisible();
  expect((await counts(user)).unread).toBe(0);

  await page.getByRole("tab", { name: "Lixeira" }).click();
  await expect(page.getByText("A lixeira está vazia.")).toBeVisible();
  await noHorizontalOverflow(page);
});

test("each person sees and changes only their own notifications", async ({ page }) => {
  const ana = await withNotes("dona", ["Só da Ana"]);
  const bia = await withNotes("outra", ["Só da Bia"]);
  const listed = await api<{ notifications: { id: string }[] }>(
    ana.token,
    "GET",
    "/api/notifications",
  );
  const anaNote = listed.data.notifications[0]!.id;

  await loginQuick(page, bia);
  await page.goto("/notificacoes");
  await expect(row(page.getByRole("tabpanel"), "Só da Bia")).toBeVisible();
  await expect(page.getByText("Só da Ana")).toHaveCount(0);

  // Even a forged request through the site cannot touch another person's notification.
  const forged = await page.request.delete(`/api/bff/notifications/${anaNote}`);
  expect(forged.status()).toBe(404);
  expect(await counts(ana)).toEqual({ unread: 1, trash: 0 });
});

test("a failed action says so and leaves the notification where it was", async ({ page }) => {
  const user = await withNotes("falha", ["Resiste"]);
  await loginQuick(page, user);
  await page.goto("/notificacoes");
  await page.route("**/api/bff/notifications/*", (route) =>
    route.request().method() === "DELETE"
      ? route.fulfill({ status: 503, json: { message: "Não foi possível falar com o servidor." } })
      : route.continue(),
  );
  const list = page.getByRole("tabpanel");
  await row(list, "Resiste")
    .getByRole("button", { name: /^Excluir/ })
    .click();
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível falar" })).toBeVisible();
  await expect(row(list, "Resiste")).toBeVisible();
  expect((await counts(user)).trash).toBe(0);
});

test("the page shows placeholders while loading and an error with a retry", async ({ page }) => {
  const user = await withNotes("carrega", ["Item"]);
  await loginQuick(page, user);
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let failing = true;
  await page.route("**/api/bff/notifications?*", async (route) => {
    await held;
    if (failing) {
      await route.fulfill({ status: 503, json: { message: "fora do ar" } });
    } else {
      await route.continue();
    }
  });
  await page.goto("/notificacoes");
  await expect(page.getByRole("status").filter({ hasText: "Carregando os avisos" })).toBeVisible();
  release();
  await expect(page.getByText("Não foi possível carregar os avisos agora.")).toBeVisible();
  failing = false;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(row(page.getByRole("tabpanel"), "Item")).toBeVisible();
});

test("an unauthenticated visit to the page goes to the sign-in", async ({ page }) => {
  await page.goto("/notificacoes");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fnotificacoes/);
});
