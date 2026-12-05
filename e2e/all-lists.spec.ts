import { expect, test, type Page } from "@playwright/test";

import { addMember, api, createList, registerUser, type TestUser } from "./support/api";
import { WEB_URL } from "./support/env";
import { loginQuick, noHorizontalOverflow, ready } from "./support/ui";

const newListButton = (page: Page) => page.getByRole("button", { name: "Nova lista" });

async function deleteAllLists(user: TestUser) {
  const { data } = await api<{ lists: { id: string }[] }>(user.token, "GET", "/api/lists");
  for (const list of data.lists) await api(user.token, "DELETE", `/api/lists/${list.id}`);
}

test("the header has no Nova lista; with no lists the section offers only Nova lista", async ({
  page,
}) => {
  const user = await registerUser("sem-listas", "Sara");
  await deleteAllLists(user);
  await loginQuick(page, user);
  await page.goto("/");

  await expect(page.getByText(/Nenhuma lista ainda/)).toBeVisible();
  await expect(page.getByRole("banner").getByRole("button", { name: /Nova/ })).toHaveCount(0);
  await expect(newListButton(page)).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver todas" })).toHaveCount(0);

  const create = newListButton(page);
  await ready(create);
  await create.click();
  const dialog = page.getByRole("dialog", { name: "Nova lista" });
  await dialog.getByLabel("Nome da lista").fill("Aniversário");
  await dialog.getByRole("button", { name: "Criar", exact: true }).click();
  await expect(page.getByRole("link", { name: /Aniversário/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver todas" })).toBeVisible();
});

test("the home page shows six lists and Ver todas opens all of them", async ({ page }) => {
  // Every account starts with "Minha lista", the oldest: it is the seventh.
  const user = await registerUser("sete-listas", "Sete");
  for (const name of ["Um", "Dois", "Três", "Quatro", "Cinco", "Seis"]) {
    await createList(user, name);
  }
  await loginQuick(page, user);
  await page.goto("/");

  await expect(page.locator("article")).toHaveCount(6);
  await expect(page.getByRole("link", { name: /Minha lista/ })).toHaveCount(0);

  const all = page.getByRole("link", { name: "Ver todas" });
  await ready(all);
  await all.click();
  await expect(page).toHaveURL(/\/listas$/);
  await expect(page.getByRole("heading", { name: "Suas listas", level: 1 })).toBeVisible();
  // Count inside the region: after a move in the app, the hidden home page stays in the document.
  const mine = page.getByRole("region", { name: "Minhas listas" });
  await expect(mine.locator("article")).toHaveCount(7);
  await expect(mine.getByRole("link", { name: /Minha lista/ })).toBeVisible();
});

test("/listas splits own and shared lists and searches names without accents", async ({ page }) => {
  const user = await registerUser("grupos", "Gabi");
  const friend = await registerUser("amiga", "Ana");
  const own = await createList(user, "Chá de bebê");
  await addMember(user, own.id, friend, "viewer");
  const theirs = await createList(friend, "Natal da Ana");
  await addMember(friend, theirs.id, user, "editor");

  await loginQuick(page, user);
  await page.goto("/listas");

  const mine = page.getByRole("region", { name: "Minhas listas" });
  const shared = page.getByRole("region", { name: "Compartilhadas comigo" });
  const ownCard = mine.getByRole("listitem").filter({ hasText: "Chá de bebê" });
  await expect(ownCard).toBeVisible();
  await expect(ownCard.getByText("Compartilhada", { exact: true })).toBeVisible();
  await expect(mine.getByRole("link", { name: /Minha lista/ })).toBeVisible();
  await expect(shared.getByRole("link", { name: /Natal da Ana/ })).toBeVisible();
  await expect(shared.getByText("Pode editar")).toBeVisible();
  await noHorizontalOverflow(page);

  const search = page.getByRole("searchbox", { name: "Buscar listas" });
  await ready(search);
  await search.fill("CHA");
  await expect(page.locator("article")).toHaveCount(1);
  await expect(mine.getByRole("link", { name: /Chá de bebê/ })).toBeVisible();
  await expect(shared).toHaveCount(0);

  await search.fill("viagem");
  await expect(page.getByText("Nenhuma lista com “viagem”.")).toBeVisible();
  await expect(page.locator("article")).toHaveCount(0);

  await search.fill("");
  await expect(page.locator("article")).toHaveCount(3);
});

test("a list is created, renamed and deleted on /listas", async ({ page }) => {
  const user = await registerUser("pagina-listas");
  await loginQuick(page, user);
  await page.goto("/listas");

  const create = newListButton(page);
  await ready(create);
  await create.click();
  await page.getByLabel("Nome da lista").fill("Viagem");
  await page.getByRole("button", { name: "Criar", exact: true }).click();
  const card = page.getByRole("listitem").filter({ hasText: "Viagem" });
  await expect(card).toBeVisible();

  await card.getByRole("button", { name: /^Ações de / }).click();
  await page.getByRole("menuitem", { name: "Renomear" }).click();
  await page.getByLabel("Nome da lista").fill("Viagem à praia");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  const renamed = page.getByRole("listitem").filter({ hasText: "Viagem à praia" });
  await expect(renamed).toBeVisible();

  await renamed.getByRole("button", { name: /^Ações de / }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Viagem à praia" })).toHaveCount(0);
});

test("/listas asks for a sign-in", async ({ page }) => {
  await page.goto("/listas");
  await expect(page).toHaveURL(`${WEB_URL}/entrar?next=%2Flistas`);
});
